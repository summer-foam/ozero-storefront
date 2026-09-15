import { afterEach, describe, expect, it, vi } from 'vitest'
import { addShopifyCartDeliveryAddress, addShopifyCartLine, createShopifyCart, getShopifyCart, getShopifyCheckout, removeShopifyCartLine, updateShopifyCartBuyerIdentity, updateShopifyCartDiscounts, updateShopifyCartLine } from '../../../services/api/shopify-cart'

afterEach(() => vi.unstubAllGlobals())
describe('cart API context transport', () => {
  it('carries optional context and last confirmed country on every operation', async () => {
    const fetcher = vi.fn().mockResolvedValue({ cart: null })
    vi.stubGlobal('$fetch', fetcher)
    const context = { country: 'KR', language: 'KO', expectedBuyerCountryCode: 'KR' }
    await getShopifyCart('cart', context)
    await createShopifyCart({ variantId: 'variant', quantity: 1 }, 'KR', context)
    await addShopifyCartLine('cart', { variantId: 'variant', quantity: 1 }, context)
    await updateShopifyCartLine('cart', 'line', 2, undefined, context)
    await removeShopifyCartLine('cart', 'line', context)
    await updateShopifyCartDiscounts('cart', ['SAVE'], context)
    await updateShopifyCartBuyerIdentity('cart', { countryCode: 'KR' }, context)
    await addShopifyCartDeliveryAddress('cart', { address1: 'Test', city: 'Seoul', zip: '00000', countryCode: 'KR' }, context)
    expect(fetcher).toHaveBeenCalledTimes(8)
    for (const call of fetcher.mock.calls) expect(call[1].body).toMatchObject(context)
  })
  it('carries checkout context without weakening session binding', async () => {
    const fetcher = vi.fn().mockResolvedValue({ sessionKey: 'account-A' })
    vi.stubGlobal('$fetch', fetcher)
    await getShopifyCheckout('cart', { country: 'US', language: 'EN' })
    expect(fetcher).toHaveBeenNthCalledWith(2, '/api/shopify/checkout', expect.objectContaining({ body: { cartId: 'cart', country: 'US', language: 'EN' }, headers: { 'X-Ozero-Session': 'account-A' } }))
  })
})
