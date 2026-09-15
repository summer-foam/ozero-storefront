import { createEvent, readBody } from 'h3'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import checkout from '../../../server/api/shopify/checkout.post'
import { CustomerAuthError } from '../../../server/utils/shopify/customer-auth'

const { session, fetcher, runtime } = vi.hoisted(() => ({
  session: vi.fn(), fetcher: vi.fn(),
  runtime: { public: { siteUrl: 'https://shop.test' }, shopify: { storeDomain: 'store.myshopify.com', storefrontPrivateToken: 'private', storefrontApiVersion: '2026-07', buyerIpHeader: '' } },
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => runtime }))
vi.mock('h3', async original => ({ ...await original<typeof import('h3')>(), readBody: vi.fn() }))
vi.mock('~~/server/utils/shopify/customer-session', async original => ({ ...await original<typeof import('~~/server/utils/shopify/customer-session')>(), getCustomerSession: session }))

const cartId = 'gid://shopify/Cart/test?key=secret'
const money = { amount: '10', currencyCode: 'USD' }
const raw = { id: cartId, buyerIdentity: { countryCode: 'US' }, cost: { subtotalAmount: money, totalAmount: money }, checkoutUrl: 'https://store.myshopify.com/cart/c/fresh', lines: { nodes: [{ id: 'gid://shopify/CartLine/1', quantity: 1, cost: { amountPerQuantity: money, subtotalAmount: money, totalAmount: money }, merchandise: { id: 'gid://shopify/ProductVariant/1', price: money } }] } }
function event(binding: string | undefined = 'guest', extra: Record<string, string> = {}) {
  const headers = new Map()
  return createEvent({ headers: { origin: 'https://shop.test', ...(binding ? { 'x-ozero-session': binding } : {}), ...extra }, socket: { remoteAddress: '203.0.113.9' } } as unknown as Parameters<typeof createEvent>[0], {
    getHeader: (name: string) => headers.get(name), setHeader: (name: string, value: unknown) => headers.set(name, value),
  } as unknown as Parameters<typeof createEvent>[1])
}
beforeEach(() => {
  vi.clearAllMocks(); session.mockReset(); session.mockResolvedValue(null); runtime.shopify.buyerIpHeader = ''
  vi.mocked(readBody).mockResolvedValue({ cartId, customerAccessToken: 'forged-token', buyerIp: '192.0.2.1' })
  fetcher.mockImplementation(async (_url, options) => ({ ok: true, json: async () => ({ data: JSON.parse(options.body).query.includes('mutation') ? { cartBuyerIdentityUpdate: { cart: raw } } : { cart: raw } }) }))
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => vi.unstubAllGlobals())

describe('hosted checkout identity boundary', () => {
  it('uses the refreshed server session and socket IP, ignoring caller identity and forwarded IP', async () => {
    session.mockResolvedValue({ accessToken: 'refreshed-token', sessionKey: 'A' })
    const result = await checkout(event('A', { 'x-forwarded-for': '192.0.2.2', 'shopify-storefront-buyer-ip': '192.0.2.3' }))
    const options = fetcher.mock.calls[0]![1]
    expect(JSON.parse(options.body).variables.buyerIdentity.customerAccessToken).toBe('refreshed-token')
    expect(options.headers['Shopify-Storefront-Buyer-IP']).toBe('203.0.113.9')
    expect(JSON.stringify(result)).not.toContain('refreshed-token')
    expect(result.checkoutUrl).toBe(raw.checkoutUrl)
  })
  it('clears credentials when the verified caller is a guest', async () => {
    await checkout(event())
    expect(JSON.parse(fetcher.mock.calls[0]![1].body).variables.buyerIdentity).toEqual({ customerAccessToken: null, email: null, phone: null, countryCode: 'US' })
  })
  it.each([undefined, 'old-session', 'guest'])('rejects missing/stale binding %s before touching the cart', async binding => {
    session.mockResolvedValue({ accessToken: 'token', sessionKey: 'A' })
    const request = event(binding)
    if (binding === undefined) delete request.node.req.headers['x-ozero-session']
    await expect(checkout(request)).rejects.toMatchObject({ statusCode: 409 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('rejects an expired session that the browser still considers signed in', async () => {
    await expect(checkout(event('A'))).rejects.toMatchObject({ statusCode: 409 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('does not silently continue as guest after a session refresh outage', async () => {
    session.mockRejectedValue(new CustomerAuthError(502, 'Unavailable'))
    await expect(checkout(event('A'))).rejects.toMatchObject({ statusCode: 502 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('rejects logout during checkout preparation', async () => {
    session.mockResolvedValueOnce({ accessToken: 'token', sessionKey: 'A' }).mockResolvedValueOnce(null)
    await expect(checkout(event('A'))).rejects.toMatchObject({ statusCode: 409 })
  })
  it('does not let an old account overwrite a newer checkout on the same cart', async () => {
    let revoked = false
    let buyer = ''
    let releaseA!: () => void
    let startedA!: () => void
    let finishedA!: () => void
    const slowA = new Promise<void>(resolve => { releaseA = resolve })
    const started = new Promise<void>(resolve => { startedA = resolve })
    const finished = new Promise<void>(resolve => { finishedA = resolve })
    session.mockImplementation(async request => {
      const key = request.node.req.headers['x-ozero-session']
      return key === 'A' && revoked ? null : { accessToken: key, sessionKey: key }
    })
    fetcher.mockImplementation(async (_url, options) => {
      const body = JSON.parse(options.body)
      if (body.query.includes('mutation')) {
        const token = body.variables.buyerIdentity.customerAccessToken
        if (token === 'A') { startedA(); await slowA }
        buyer = token
        if (token === 'A') finishedA()
        return { ok: true, json: async () => ({ data: { cartBuyerIdentityUpdate: { cart: raw } } }) }
      }
      await finished
      return { ok: true, json: async () => ({ data: { cart: { ...raw, checkoutUrl: `https://store.myshopify.com/checkout/${buyer}` } } }) }
    })
    const first = checkout(event('A')).catch(error => error)
    await started
    revoked = true
    const second = checkout(event('B'))
    // Let B reach its mutation/query (or the cart lock) before releasing A.
    await new Promise<void>(resolve => setImmediate(resolve))
    releaseA()
    expect(await first).toMatchObject({ statusCode: 409 })
    expect((await second).checkoutUrl).toBe('https://store.myshopify.com/checkout/B')
  })
  it('rejects cross-origin requests', async () => {
    await expect(checkout(event('guest', { origin: 'https://evil.test' }))).rejects.toMatchObject({ statusCode: 403 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('uses only an explicitly configured single-IP ingress header', async () => {
    runtime.shopify.buyerIpHeader = 'cf-connecting-ip'
    await checkout(event('guest', { 'cf-connecting-ip': '2001:db8::1', 'x-forwarded-for': '192.0.2.2' }))
    expect(fetcher.mock.calls[0]![1].headers['Shopify-Storefront-Buyer-IP']).toBe('2001:db8::1')
  })
  it.each(['', 'not-an-ip', '192.0.2.1, 192.0.2.2'])('fails closed on invalid trusted ingress IP %s', async value => {
    runtime.shopify.buyerIpHeader = 'cf-connecting-ip'
    await expect(checkout(event('guest', { 'cf-connecting-ip': value }))).rejects.toMatchObject({ statusCode: 503 })
    expect(fetcher).not.toHaveBeenCalled()
  })
})
