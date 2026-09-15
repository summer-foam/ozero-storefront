import { describe, expect, it, vi } from 'vitest'
import { runShopifyCartRequest } from '../../../server/utils/shopify/cart-context'
import { withShopifyCartLock } from '../../../server/utils/shopify/cart-lock'
import { prepareHostedCheckout } from '../../../server/utils/shopify/checkout'

const cartId = 'gid://shopify/Cart/coordination?key=secret'
const money = { amount: '10', currencyCode: 'USD' }
function cart(country: string) {
  return { id: cartId, buyerIdentity: { countryCode: country }, cost: { subtotalAmount: money, totalAmount: money },
    checkoutUrl: 'https://store.myshopify.com/cart/c/fresh',
    lines: { nodes: [{ id: 'gid://shopify/CartLine/1', quantity: 1, cost: { amountPerQuantity: money, subtotalAmount: money, totalAmount: money }, merchandise: { id: 'gid://shopify/ProductVariant/1', price: money } }] } }
}
const add = { operation: 'add' as const, cartId, variantId: 'gid://shopify/ProductVariant/1', quantity: 1, country: 'KR', language: 'KO' }

describe('shared cart and checkout coordination', () => {
  it('localizes a read without changing buyer country', async () => {
    const query = vi.fn().mockResolvedValue({ cart: cart('US') })
    expect((await runShopifyCartRequest({ operation: 'get', cartId, country: 'KR', language: 'KO' }, { query })).cart?.buyerCountryCode).toBe('US')
    expect(query).toHaveBeenCalledTimes(1)
    expect(query.mock.calls[0]![1]).toMatchObject({ language: 'KO' })
  })
  it('rejects stale expected country before writing', async () => {
    const query = vi.fn().mockResolvedValue({ cart: cart('JP') })
    await expect(runShopifyCartRequest({ ...add, expectedBuyerCountryCode: 'KR' }, { query })).rejects.toMatchObject({ name: 'ShopifyCartContextError' })
    expect(query).toHaveBeenCalledTimes(1)
  })
  it('does not write when synchronization returns a different actual country', async () => {
    const query = vi.fn().mockResolvedValueOnce({ cart: cart('US') }).mockResolvedValue({ cartBuyerIdentityUpdate: { cart: cart('US') } })
    await expect(runShopifyCartRequest(add, { query })).rejects.toMatchObject({ name: 'ShopifyCartContextError' })
    expect(query).toHaveBeenCalledTimes(2)
  })
  it('preserves synchronization warnings through the requested write', async () => {
    const warning = { code: 'MERCHANDISE_NOT_ENOUGH_STOCK', message: 'Quantity adjusted', target: 'line' }
    const query = vi.fn().mockResolvedValueOnce({ cart: cart('US') })
      .mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: cart('KR'), warnings: [warning] } })
      .mockResolvedValueOnce({ cartLinesAdd: { cart: cart('KR'), warnings: [] } })
    expect((await runShopifyCartRequest(add, { query })).cart?.warnings).toEqual([warning])
  })
  it('returns expired reads and rejects expired writes without attempting a mutation', async () => {
    const query = vi.fn().mockResolvedValue({ cart: null })
    expect(await runShopifyCartRequest({ operation: 'get', cartId }, { query })).toEqual({ cart: null })
    await expect(runShopifyCartRequest(add, { query })).rejects.toThrow(/expired/)
    expect(query).toHaveBeenCalledTimes(2)
  })
  it('retains country synchronization warnings when the subsequent write is rejected', async () => {
    const synchronizationWarning = { code: 'MERCHANDISE_OUT_OF_STOCK', message: 'Unavailable item removed', target: 'old-line' }
    const mutationWarning = { code: 'MERCHANDISE_NOT_ENOUGH_STOCK', message: 'Quantity adjusted', target: 'new-line' }
    const userErrors = [{ field: ['lines', '0'], code: 'INVALID', message: 'Cannot add this item' }]
    const query = vi.fn().mockResolvedValueOnce({ cart: cart('US') })
      .mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: cart('KR'), warnings: [synchronizationWarning] } })
      .mockResolvedValueOnce({ cartLinesAdd: { cart: cart('KR'), warnings: [mutationWarning], userErrors } })

    await expect(runShopifyCartRequest(add, { query })).rejects.toMatchObject({
      name: 'ShopifyCartMutationError',
      userErrors,
      warnings: [synchronizationWarning, mutationWarning],
    })
  })
  it('keeps country synchronization and writes indivisible from preparing checkout', async () => {
    let country = 'US'
    let release!: () => void
    let started!: () => void
    const paused = new Promise<void>(resolve => { release = resolve })
    const syncing = new Promise<void>(resolve => { started = resolve })
    const operations: string[] = []
    const query = vi.fn().mockImplementation(async (document, variables) => {
      if (document.includes('cartBuyerIdentityUpdate')) {
        country = variables.buyerIdentity.countryCode
        operations.push(`buyer:${country}`)
        if (country === 'KR') { started(); await paused }
        return { cartBuyerIdentityUpdate: { cart: cart(country) } }
      }
      if (document.includes('cartLinesAdd')) {
        operations.push(`add:${country}`)
        return { cartLinesAdd: { cart: cart(country) } }
      }
      operations.push(`get:${country}`)
      return { cart: cart(country) }
    })
    const write = runShopifyCartRequest(add, { query })
    await syncing
    const checkout = withShopifyCartLock(cartId, () => prepareHostedCheckout(cartId, { storeDomain: 'store.myshopify.com' }, { query }))
    await new Promise<void>(resolve => setImmediate(resolve))
    expect(operations).toEqual(['get:US', 'buyer:KR'])
    release()
    expect((await write).cart?.buyerCountryCode).toBe('KR')
    expect((await checkout).cart.buyerCountryCode).toBe('US')
    expect(operations).toEqual(['get:US', 'buyer:KR', 'add:KR', 'buyer:US', 'get:US'])
  })
  it('releases a failed lock and uses cart identity independent of the secret', async () => {
    const calls: string[] = []
    const first = withShopifyCartLock(cartId, async () => { calls.push('first'); throw new Error('failed') }).catch(() => {})
    const next = withShopifyCartLock(cartId.replace('secret', 'rotated'), async () => { calls.push('next') })
    await Promise.all([first, next])
    expect(calls).toEqual(['first', 'next'])
  })
})
