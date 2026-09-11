import { describe, expect, it, vi } from 'vitest'
import { prepareHostedCheckout } from '../../../server/utils/shopify/checkout'

const rawCart = { id: 'gid://shopify/Cart/token?key=secret', checkoutUrl: 'https://store.myshopify.com/cart/c/new?key=opaque', lines: { nodes: [{ id: 'gid://shopify/CartLine/1', quantity: 2, merchandise: { id: 'gid://shopify/ProductVariant/1', price: { amount: '20', currencyCode: 'USD' } } }] } }
describe('server hosted checkout preparation', () => {
  it('gets a fresh Shopify cart and returns only its verified checkout URL', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: rawCart } }).mockResolvedValue({ cart: rawCart })
    const result = await prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query })
    expect(query).toHaveBeenCalledWith(expect.stringContaining('cart(id:'), { cartId: rawCart.id })
    expect(result.checkoutUrl).toBe(rawCart.checkoutUrl)
    expect(result.cart.items[0]?.quantity).toBe(2)
  })
  it('binds the current server token before fetching a fresh checkout', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: rawCart } }).mockResolvedValue({ cart: rawCart })
    await prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query }, 'current-customer-token')
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('cartBuyerIdentityUpdate'), {
      cartId: rawCart.id, buyerIdentity: { customerAccessToken: 'current-customer-token', email: null, phone: null },
    })
    expect(query).toHaveBeenNthCalledWith(2, expect.stringContaining('cart(id:'), { cartId: rawCart.id })
  })
  it('clears a previous buyer identity for guest checkout', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: rawCart } }).mockResolvedValue({ cart: rawCart })
    await prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query })
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('cartBuyerIdentityUpdate'), {
      cartId: rawCart.id, buyerIdentity: { customerAccessToken: null, email: null, phone: null },
    })
  })
  it('does not return a checkout when identity binding fails', async () => {
    const query = vi.fn().mockResolvedValue({ cartBuyerIdentityUpdate: { cart: rawCart, userErrors: [{ message: 'Invalid token' }] } })
    await expect(prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query }, 'expired')).rejects.toThrow()
    expect(query).toHaveBeenCalledTimes(1)
  })
  it.each([null, { ...rawCart, lines: { nodes: [] } }, { ...rawCart, id: 'gid://shopify/Cart/other' }, { ...rawCart, checkoutUrl: 'https://evil.test/checkout' }])('rejects unusable or unexpected Shopify cart %#', async cart => {
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: rawCart } }).mockResolvedValue({ cart })
    await expect(prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query })).rejects.toThrow()
  })
  it('does not fall back when Shopify is unavailable', async () => {
    await expect(prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query: vi.fn().mockRejectedValue(new Error('offline')) })).rejects.toThrow()
  })
})
