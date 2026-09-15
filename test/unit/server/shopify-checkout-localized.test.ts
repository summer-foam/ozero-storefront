import { describe, expect, it, vi } from 'vitest'
import { prepareHostedCheckout } from '../../../server/utils/shopify/checkout'

// Simulate a reviewed release flag without enabling JP/KR in production config.
vi.mock('~~/config/storefront-markets', async original => {
  const actual = await original<typeof import('~~/config/storefront-markets')>()
  return { ...actual, resolveStorefrontContext: (input: Parameters<typeof actual.resolveStorefrontContext>[0]) => ({ ...actual.resolveStorefrontContext(input), checkoutEnabled: true }) }
})

describe('approved localized checkout', () => {
  it.each([['KR', 'KO'], ['JP', 'JA']])('uses fresh %s/%s checkout data after buyer synchronization', async (country, language) => {
    const money = { amount: '20', currencyCode: 'USD' }
    const cart = { id: 'gid://shopify/Cart/localized', buyerIdentity: { countryCode: country },
      checkoutUrl: `https://store.myshopify.com/cart/c/fresh?locale=${language.toLowerCase()}`,
      cost: { subtotalAmount: money, totalAmount: money },
      lines: { nodes: [{ id: 'line', quantity: 1, cost: { amountPerQuantity: money, subtotalAmount: money, totalAmount: money }, merchandise: { id: 'variant', price: money } }] } }
    const warnings = [{ code: 'MERCHANDISE_NOT_ENOUGH_STOCK', message: 'Adjusted', target: 'line' }]
    const query = vi.fn().mockResolvedValueOnce({ cartBuyerIdentityUpdate: { cart: { ...cart, checkoutUrl: 'https://store.myshopify.com/cart/c/old' }, warnings } })
      .mockResolvedValueOnce({ cart })
    const result = await prepareHostedCheckout(cart.id, { storeDomain: 'store.myshopify.com' }, { query }, null, { country, language })
    expect(query.mock.calls.map(call => call[1].language)).toEqual([language, language])
    expect(query.mock.calls[0]![1].buyerIdentity.countryCode).toBe(country)
    expect(result.checkoutUrl).toBe(cart.checkoutUrl)
    expect(result.cart.warnings).toEqual(warnings)
  })
})
