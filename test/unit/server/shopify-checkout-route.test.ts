import { Readable } from 'node:stream'
import { createEvent } from 'h3'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import checkout from '../../../server/api/shopify/checkout.post'
import { CustomerAuthError } from '../../../server/utils/shopify/customer-auth'

const { session, fetcher, runtime } = vi.hoisted(() => ({
  session: vi.fn(), fetcher: vi.fn(),
  runtime: {
    public: { siteUrl: 'https://shop.test' },
    security: { rateLimitKey: 'test-only-private-hmac-key', trustedClientIpHeader: '' },
    shopify: { storeDomain: 'store.myshopify.com', storefrontPrivateToken: 'private', storefrontApiVersion: '2026-07', buyerIpHeader: '' },
  },
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => runtime }))
vi.mock('~~/server/utils/shopify/customer-session', async original => ({ ...await original<typeof import('~~/server/utils/shopify/customer-session')>(), getCustomerSession: session }))

const sessionKey = (value: string) => value.repeat(32).slice(0, 32)
const keyA = sessionKey('A')
const keyB = sessionKey('B')
let testSequence = 0
let activeCartId = 'gid://shopify/Cart/test-0?key=secret'
const money = { amount: '10', currencyCode: 'USD' }
const raw = (cartId = activeCartId) => ({ id: cartId, buyerIdentity: { countryCode: 'US' }, cost: { subtotalAmount: money, totalAmount: money }, checkoutUrl: 'https://store.myshopify.com/cart/c/fresh', lines: { nodes: [{ id: 'gid://shopify/CartLine/1', quantity: 1, cost: { amountPerQuantity: money, subtotalAmount: money, totalAmount: money }, merchandise: { id: 'gid://shopify/ProductVariant/1', price: money } }] } })
function event(binding: string | undefined = 'guest', extra: Record<string, string> = {}, body: unknown = { cartId: activeCartId, customerAccessToken: 'forged-token', buyerIp: '192.0.2.1' }, remoteAddress = '203.0.113.9') {
  const responseHeaders = new Map<string, string>()
  const serialized = typeof body === 'string' ? body : JSON.stringify(body)
  const input = Readable.from([serialized]) as Readable & { headers: Record<string, string>, socket: { remoteAddress: string } }
  input.headers = {
    'content-type': 'application/json', origin: 'https://shop.test', 'sec-fetch-site': 'same-origin',
    ...(binding ? { 'x-ozero-session': binding } : {}), ...extra,
  }
  input.socket = { remoteAddress }
  const requestEvent = createEvent(input as never, {
    getHeader: (name: string) => responseHeaders.get(name.toLowerCase()),
    setHeader: (name: string, value: string | number) => responseHeaders.set(name.toLowerCase(), String(value)),
  } as never)
  return { event: requestEvent, responseHeaders }
}
beforeEach(() => {
  vi.clearAllMocks(); session.mockReset(); session.mockResolvedValue(null); runtime.shopify.buyerIpHeader = ''
  runtime.public.siteUrl = 'https://shop.test'; runtime.security.rateLimitKey = 'test-only-private-hmac-key'; runtime.security.trustedClientIpHeader = ''
  testSequence += 1
  activeCartId = `gid://shopify/Cart/test-${testSequence}?key=secret`
  fetcher.mockImplementation(async (_url, options) => {
    const payload = JSON.parse(options.body)
    const cart = raw(payload.variables.cartId)
    return { ok: true, json: async () => ({ data: payload.query.includes('mutation') ? { cartBuyerIdentityUpdate: { cart } } : { cart } }) }
  })
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => vi.unstubAllGlobals())

describe('hosted checkout identity boundary', () => {
  it('uses the refreshed server session and socket IP, ignoring caller identity and forwarded IP', async () => {
    session.mockResolvedValue({ accessToken: 'refreshed-token', sessionKey: keyA })
    const result = await checkout(event(keyA, { 'x-forwarded-for': '192.0.2.2', 'shopify-storefront-buyer-ip': '192.0.2.3' }).event)
    const options = fetcher.mock.calls[0]![1]
    expect(JSON.parse(options.body).variables.buyerIdentity.customerAccessToken).toBe('refreshed-token')
    expect(options.headers['Shopify-Storefront-Buyer-IP']).toBe('203.0.113.9')
    expect(JSON.stringify(result)).not.toContain('refreshed-token')
    expect(result.checkoutUrl).toBe(raw().checkoutUrl)
  })
  it('clears credentials when the verified caller is a guest', async () => {
    await checkout(event().event)
    expect(JSON.parse(fetcher.mock.calls[0]![1].body).variables.buyerIdentity).toEqual({ customerAccessToken: null, email: null, phone: null, countryCode: 'US' })
  })
  it.each([undefined, 'old-session', 'guest'])('rejects missing/stale binding %s before touching the cart', async binding => {
    session.mockResolvedValue({ accessToken: 'token', sessionKey: keyA })
    const request = event(binding)
    if (binding === undefined) delete request.event.node.req.headers['x-ozero-session']
    await expect(checkout(request.event)).rejects.toMatchObject({ statusCode: 409 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('rejects an expired session that the browser still considers signed in', async () => {
    await expect(checkout(event(keyA).event)).rejects.toMatchObject({ statusCode: 409 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('does not silently continue as guest after a session refresh outage', async () => {
    session.mockRejectedValue(new CustomerAuthError(502, 'Unavailable'))
    await expect(checkout(event(keyA).event)).rejects.toMatchObject({ statusCode: 502 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('rejects logout during checkout preparation', async () => {
    session.mockResolvedValueOnce({ accessToken: 'token', sessionKey: keyA }).mockResolvedValueOnce(null)
    await expect(checkout(event(keyA).event)).rejects.toMatchObject({ statusCode: 409 })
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
      return key === keyA && revoked ? null : { accessToken: key, sessionKey: key }
    })
    fetcher.mockImplementation(async (_url, options) => {
      const body = JSON.parse(options.body)
      if (body.query.includes('mutation')) {
        const token = body.variables.buyerIdentity.customerAccessToken
        if (token === keyA) { startedA(); await slowA }
        buyer = token
        if (token === keyA) finishedA()
        return { ok: true, json: async () => ({ data: { cartBuyerIdentityUpdate: { cart: raw(body.variables.cartId) } } }) }
      }
      await finished
      return { ok: true, json: async () => ({ data: { cart: { ...raw(body.variables.cartId), checkoutUrl: `https://store.myshopify.com/checkout/${buyer}` } } }) }
    })
    const first = checkout(event(keyA).event).catch(error => error)
    await started
    revoked = true
    const second = checkout(event(keyB).event)
    // Let B reach its mutation/query (or the cart lock) before releasing A.
    await new Promise<void>(resolve => setImmediate(resolve))
    releaseA()
    expect(await first).toMatchObject({ statusCode: 409 })
    expect((await second).checkoutUrl).toBe(`https://store.myshopify.com/checkout/${keyB}`)
  })
  it('rejects cross-origin requests', async () => {
    await expect(checkout(event('guest', { origin: 'https://evil.test' }).event)).rejects.toMatchObject({ statusCode: 403 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('uses only an explicitly configured single-IP ingress header', async () => {
    runtime.shopify.buyerIpHeader = 'cf-connecting-ip'
    await checkout(event('guest', { 'cf-connecting-ip': '2001:db8::1', 'x-forwarded-for': '192.0.2.2' }).event)
    expect(fetcher.mock.calls[0]![1].headers['Shopify-Storefront-Buyer-IP']).toBe('2001:db8::1')
  })
  it.each(['', 'not-an-ip', '192.0.2.1, 192.0.2.2'])('fails closed on invalid trusted ingress IP %s', async value => {
    runtime.shopify.buyerIpHeader = 'cf-connecting-ip'
    await expect(checkout(event('guest', { 'cf-connecting-ip': value }).event)).rejects.toMatchObject({ statusCode: 503 })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('rejects an oversized streamed body before Shopify access', async () => {
    await expect(checkout(event('guest', {}, `{"padding":"${'x'.repeat(8_193)}"}`).event)).rejects.toMatchObject({ statusCode: 413 })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('rejects an invalid envelope before reporting missing rate-limit security', async () => {
    runtime.security.rateLimitKey = ''
    const requestEvent = event('guest', { 'content-type': 'text/plain' })
    await expect(checkout(requestEvent.event)).rejects.toMatchObject({ statusCode: 415 })
    expect(requestEvent.responseHeaders.get('cache-control')).toBe('no-store')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('fails closed on missing rate-limit security after accepting a valid envelope', async () => {
    runtime.security.rateLimitKey = ''
    const requestEvent = event()
    await expect(checkout(requestEvent.event)).rejects.toMatchObject({ statusCode: 503 })
    expect(requestEvent.responseHeaders.get('cache-control')).toBe('no-store')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('rejects malformed session bindings before limiter or Shopify use', async () => {
    await expect(checkout(event('short-session').event)).rejects.toMatchObject({ statusCode: 409 })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('limits checkout preparation to 20 requests per IP per 15 minutes', async () => {
    session.mockImplementation(async request => ({ accessToken: 'token', sessionKey: request.node.req.headers['x-ozero-session'] }))
    for (let count = 0; count < 20; count += 1) {
      await checkout(event(sessionKey(`i${count}`), {}, { cartId: `gid://shopify/Cart/checkout-ip-${count}?key=secret` }, '203.0.113.40').event)
    }
    fetcher.mockClear()
    const denied = event(sessionKey('z'), {}, { cartId: 'gid://shopify/Cart/checkout-ip-denied?key=secret' }, '203.0.113.40')
    await expect(checkout(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('900')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('limits checkout preparation to 8 requests per cart per 15 minutes', async () => {
    session.mockImplementation(async request => ({ accessToken: 'token', sessionKey: request.node.req.headers['x-ozero-session'] }))
    const sharedCart = 'gid://shopify/Cart/checkout-cart?key=secret'
    for (let count = 0; count < 8; count += 1) {
      await checkout(event(sessionKey(`c${count}`), {}, { cartId: sharedCart }, `198.51.100.${count + 30}`).event)
    }
    fetcher.mockClear()
    const denied = event(sessionKey('q'), {}, { cartId: sharedCart }, '198.51.100.50')
    await expect(checkout(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('900')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('limits checkout preparation to 8 requests per session per 15 minutes', async () => {
    const sharedSession = sessionKey('S')
    session.mockResolvedValue({ accessToken: 'token', sessionKey: sharedSession })
    for (let count = 0; count < 8; count += 1) {
      await checkout(event(sharedSession, {}, { cartId: `gid://shopify/Cart/checkout-session-${count}?key=secret` }, `192.0.2.${count + 100}`).event)
    }
    fetcher.mockClear()
    const denied = event(sharedSession, {}, { cartId: 'gid://shopify/Cart/checkout-session-denied?key=secret' }, '192.0.2.120')
    await expect(checkout(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('900')
    expect(fetcher).not.toHaveBeenCalled()
  })
})
