import { Readable } from 'node:stream'
import { createEvent } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import shipping from '../../../server/api/shopify/shipping.post'

const { quote, runtime } = vi.hoisted(() => ({ quote: vi.fn(), runtime: {
  public: { siteUrl: 'https://shop.test', shippingMode: 'fixed', shippingIncludeCarrierRates: false },
  security: { rateLimitKey: 'test-only-private-hmac-key', trustedClientIpHeader: '' },
  shopify: { storeDomain: 'store.myshopify.com', storefrontPrivateToken: 'private', storefrontApiVersion: '2026-07' },
} }))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => runtime }))
vi.mock('~~/services/shopify/shipping', async original => ({ ...await original<typeof import('~~/services/shopify/shipping')>(), quoteShopifyShipping: quote }))
const request = { cartId: 'gid://shopify/Cart/test?key=secret', country: 'US', language: 'EN', address: { address1: 'Private Street', city: 'New York', provinceCode: 'NY', zip: '10012', countryCode: 'US' } }
function event(value: unknown = request, extra: Record<string, string> = {}, remoteAddress = '203.0.113.30') {
  const responseHeaders = new Map<string, string>()
  const body = typeof value === 'string' ? value : JSON.stringify(value)
  const input = Readable.from([body]) as Readable & { headers: Record<string, string>, socket: { remoteAddress: string } }
  input.headers = { 'content-type': 'application/json', origin: 'https://shop.test', 'sec-fetch-site': 'same-origin', ...extra }
  input.socket = { remoteAddress }
  const requestEvent = createEvent(input as never, {
    getHeader: (key: string) => responseHeaders.get(key.toLowerCase()),
    setHeader: (key: string, value: string | number) => responseHeaders.set(key.toLowerCase(), String(value)),
  } as never)
  return { event: requestEvent, responseHeaders }
}
beforeEach(() => {
  vi.clearAllMocks()
  runtime.public.siteUrl = 'https://shop.test'
  runtime.public.shippingMode = 'dynamic'
  runtime.security.rateLimitKey = 'test-only-private-hmac-key'
  runtime.security.trustedClientIpHeader = ''
  quote.mockResolvedValue({ cart: null, estimate: { status: 'unavailable', reason: 'request-failed' } })
})
describe('shipping route', () => {
  it('enforces disabled mode without Shopify access', async () => {
    runtime.public.shippingMode = 'fixed'
    expect(await shipping(event().event)).toMatchObject({ cart: null, estimate: { status: 'unavailable', reason: 'disabled' } })
    expect(quote).not.toHaveBeenCalled()
  })
  it('sanitizes errors containing personal data and secrets', async () => {
    quote.mockRejectedValueOnce(new Error('Private Street secret'))
    const error = await shipping(event().event).catch(error => error)
    expect(error.statusCode).toBe(502)
    expect(JSON.stringify(error)).not.toContain('Private Street')
    expect(JSON.stringify(error)).not.toContain('secret')
  })
  it('rejects a cart without its secret before Shopify access', async () => {
    await expect(shipping(event({ ...request, cartId: 'gid://shopify/Cart/test' }).event)).rejects.toMatchObject({ statusCode: 400 })
    expect(quote).not.toHaveBeenCalled()
  })

  it('rejects an oversized declared body before Shopify access', async () => {
    await expect(shipping(event(request, { 'content-length': '65537' }).event)).rejects.toMatchObject({ statusCode: 413 })
    expect(quote).not.toHaveBeenCalled()
  })

  it('rejects an invalid envelope before reporting missing rate-limit security', async () => {
    runtime.security.rateLimitKey = ''
    const requestEvent = event(request, { 'content-type': 'text/plain' })
    await expect(shipping(requestEvent.event)).rejects.toMatchObject({ statusCode: 415 })
    expect(requestEvent.responseHeaders.get('cache-control')).toBe('no-store')
    expect(quote).not.toHaveBeenCalled()
  })

  it('fails closed on missing rate-limit security after accepting a valid envelope', async () => {
    runtime.security.rateLimitKey = ''
    const requestEvent = event()
    await expect(shipping(requestEvent.event)).rejects.toMatchObject({ statusCode: 503 })
    expect(requestEvent.responseHeaders.get('cache-control')).toBe('no-store')
    expect(quote).not.toHaveBeenCalled()
  })

  it('limits shipping quotes to 20 requests per IP per 15 minutes', async () => {
    for (let count = 0; count < 20; count += 1) {
      await shipping(event({ ...request, cartId: `gid://shopify/Cart/ip-${count}?key=secret` }, {}, '203.0.113.31').event)
    }
    quote.mockClear()
    const denied = event({ ...request, cartId: 'gid://shopify/Cart/ip-denied?key=secret' }, {}, '203.0.113.31')
    await expect(shipping(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('900')
    expect(quote).not.toHaveBeenCalled()
  })

  it('limits shipping quotes to 12 requests per cart per 15 minutes', async () => {
    const shared = { ...request, cartId: 'gid://shopify/Cart/shipping-cart?key=secret' }
    for (let count = 0; count < 12; count += 1) await shipping(event(shared, {}, `198.51.100.${count + 1}`).event)
    quote.mockClear()
    const denied = event(shared, {}, '198.51.100.20')
    await expect(shipping(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('900')
    expect(quote).not.toHaveBeenCalled()
  })
})
