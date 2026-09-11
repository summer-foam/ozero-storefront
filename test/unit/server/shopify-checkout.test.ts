import { describe, expect, it, vi } from 'vitest'
import { prepareHostedCheckout } from '../../../server/utils/shopify/checkout'

const rawCart = { id: 'gid://shopify/Cart/token?key=secret', checkoutUrl: 'https://store.myshopify.com/cart/c/new?key=opaque', lines: { nodes: [{ id: 'gid://shopify/CartLine/1', quantity: 2, merchandise: { id: 'gid://shopify/ProductVariant/1', price: { amount: '20', currencyCode: 'USD' } } }] } }
describe('server hosted checkout preparation', () => {
  it('gets a fresh Shopify cart and returns only its verified checkout URL', async () => {
    const query = vi.fn().mockResolvedValue({ cart: rawCart })
    const result = await prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query })
    expect(query).toHaveBeenCalledWith(expect.stringContaining('cart(id:'), { cartId: rawCart.id })
    expect(result.checkoutUrl).toBe(rawCart.checkoutUrl)
    expect(result.cart.items[0]?.quantity).toBe(2)
  })
  it.each([null, { ...rawCart, lines: { nodes: [] } }, { ...rawCart, id: 'gid://shopify/Cart/other' }, { ...rawCart, checkoutUrl: 'https://evil.test/checkout' }])('rejects unusable or unexpected Shopify cart %#', async cart => {
    await expect(prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query: vi.fn().mockResolvedValue({ cart }) })).rejects.toThrow()
  })
  it('does not fall back when Shopify is unavailable', async () => {
    await expect(prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query: vi.fn().mockRejectedValue(new Error('offline')) })).rejects.toThrow()
  })
})
