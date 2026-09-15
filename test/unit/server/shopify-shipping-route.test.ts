import { createEvent, readBody } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import shipping from '../../../server/api/shopify/shipping.post'

const { quote, runtime } = vi.hoisted(() => ({ quote: vi.fn(), runtime: { public: { shippingMode: 'fixed', shippingIncludeCarrierRates: false }, shopify: { storeDomain: 'store.myshopify.com', storefrontPrivateToken: 'private', storefrontApiVersion: '2026-07' } } }))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => runtime }))
vi.mock('h3', async original => ({ ...await original<typeof import('h3')>(), readBody: vi.fn() }))
vi.mock('~~/services/shopify/shipping', async original => ({ ...await original<typeof import('~~/services/shopify/shipping')>(), quoteShopifyShipping: quote }))
const request = { cartId: 'gid://shopify/Cart/test?key=secret', country: 'US', language: 'EN', address: { address1: 'Private Street', city: 'New York', provinceCode: 'NY', zip: '10012', countryCode: 'US' } }
function event() {
  const headers = new Map()
  return createEvent({ headers: {} } as Parameters<typeof createEvent>[0], { getHeader: (key: string) => headers.get(key), setHeader: (key: string, value: unknown) => headers.set(key, value) } as unknown as Parameters<typeof createEvent>[1])
}
beforeEach(() => { vi.clearAllMocks(); runtime.public.shippingMode = 'dynamic'; vi.mocked(readBody).mockResolvedValue(request) })
describe('shipping route', () => {
  it('enforces disabled mode without Shopify access', async () => {
    runtime.public.shippingMode = 'fixed'
    expect(await shipping(event())).toMatchObject({ cart: null, estimate: { status: 'unavailable', reason: 'disabled' } })
    expect(quote).not.toHaveBeenCalled()
  })
  it('sanitizes errors containing personal data and secrets', async () => {
    quote.mockRejectedValueOnce(new Error('Private Street secret'))
    const error = await shipping(event()).catch(error => error)
    expect(error.statusCode).toBe(502)
    expect(JSON.stringify(error)).not.toContain('Private Street')
    expect(JSON.stringify(error)).not.toContain('secret')
  })
  it('rejects a cart without its secret before Shopify access', async () => {
    vi.mocked(readBody).mockResolvedValue({ ...request, cartId: 'gid://shopify/Cart/test' })
    await expect(shipping(event())).rejects.toMatchObject({ statusCode: 400 })
    expect(quote).not.toHaveBeenCalled()
  })
})
