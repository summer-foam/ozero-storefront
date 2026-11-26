import { describe, expect, it, vi } from 'vitest'
import { prepareHostedCheckout } from '../../../server/utils/shopify/checkout'

const money = { amount: '20', currencyCode: 'USD' }
const rawCart = { id: 'gid://shopify/Cart/token?key=secret', buyerIdentity: { countryCode: 'US' }, cost: { subtotalAmount: money, totalAmount: money }, checkoutUrl: 'https://store.myshopify.com/cart/c/new?key=opaque', lines: { nodes: [{ id: 'gid://shopify/CartLine/1', quantity: 2, cost: { amountPerQuantity: money, subtotalAmount: money, totalAmount: money }, merchandise: { id: 'gid://shopify/ProductVariant/1', price: money } }] } }
describe('server hosted checkout preparation', () => {
  it('gets a fresh Shopify cart and returns only its verified checkout URL', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: rawCart } }).mockResolvedValue({ cart: rawCart })
    const result = await prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query })
    expect(query).toHaveBeenCalledWith(expect.stringContaining('cart(id:'), { cartId: rawCart.id, language: 'EN' })
    expect(result.checkoutUrl).toBe(rawCart.checkoutUrl)
    expect(result.cart.items[0]?.quantity).toBe(2)
  })
  it('binds the current server token before fetching a fresh checkout', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: rawCart } }).mockResolvedValue({ cart: rawCart })
    await prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query }, 'current-customer-token')
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('cartBuyerIdentityUpdate'), {
      cartId: rawCart.id, language: 'EN', buyerIdentity: { customerAccessToken: 'current-customer-token', email: null, phone: null, countryCode: 'US' },
    })
    expect(query).toHaveBeenNthCalledWith(2, expect.stringContaining('cart(id:'), { cartId: rawCart.id, language: 'EN' })
  })
  it('clears a previous buyer identity for guest checkout', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: rawCart } }).mockResolvedValue({ cart: rawCart })
    await prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query })
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('cartBuyerIdentityUpdate'), {
      cartId: rawCart.id, language: 'EN', buyerIdentity: { customerAccessToken: null, email: null, phone: null, countryCode: 'US' },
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
  it.each([{ country: 'GB', language: 'EN' }, { country: 'CA', language: 'EN' }])('rejects unsupported checkout context %j before mutation', async context => {
    const query = vi.fn()
    await expect(prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query }, null, context)).rejects.toThrow()
    expect(query).not.toHaveBeenCalled()
  })
  it('allows decoupled USD country and UI language checkout context', async () => {
    const jpCart = { ...rawCart, buyerIdentity: { countryCode: 'JP' } }
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: jpCart } }).mockResolvedValue({ cart: jpCart })
    const result = await prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query }, null, { country: 'JP', language: 'EN' })
    expect(result.checkoutUrl).toBe(rawCart.checkoutUrl)
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('cartBuyerIdentityUpdate'), expect.objectContaining({
      language: 'EN',
      buyerIdentity: expect.objectContaining({ countryCode: 'JP' }),
    }))
  })
  it.each([
    { ...rawCart, buyerIdentity: { countryCode: 'JP' } },
    { ...rawCart, buyerIdentity: undefined },
    { ...rawCart, cost: { ...rawCart.cost, totalAmount: { amount: '20', currencyCode: 'JPY' } } },
    { ...rawCart, cost: { ...rawCart.cost, totalTaxAmount: { amount: '1', currencyCode: 'KRW' } } },
    { ...rawCart, discountApplications: [{ targetType: 'LINE_ITEM', totalAllocatedAmount: { amount: '1', currencyCode: 'JPY' } }] },
    { ...rawCart, lines: { nodes: [{ ...rawCart.lines.nodes[0], cost: { ...rawCart.lines.nodes[0]!.cost, totalAmount: { amount: '20', currencyCode: 'JPY' } } }] } },
  ])('fails closed on wrong country or any non-USD cost %#', async cart => {
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: rawCart } }).mockResolvedValue({ cart })
    await expect(prepareHostedCheckout(rawCart.id, { storeDomain: 'store.myshopify.com' }, { query })).rejects.toThrow()
  })
})
