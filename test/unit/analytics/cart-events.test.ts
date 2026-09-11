import { describe, expect, it } from 'vitest'
import { buildCartAnalyticsPayload, buildCartMutationEvents } from '../../../services/analytics/cart-events'
import type { CartItem } from '../../../types/cart'

const line: CartItem = { id: 'line-1', productId: 'gid://shopify/Product/10', skuId: 'gid://shopify/ProductVariant/20', title: 'Winter gloves', quantity: 1, price: 19.95, currency: 'USD', image: '', variant: 'Black / M' }

describe('confirmed cart analytics', () => {
  it.each([
    [1, 3, 'add_to_cart', 2],
    [3, 1, 'remove_from_cart', 2],
  ] as const)('counts quantity %i → %i as a delta', (before, after, name, quantity) => {
    const events = buildCartMutationEvents({ before: [{ ...line, quantity: before }], after: [{ ...line, quantity: after }], intent: { type: 'quantity', variantIds: [line.skuId] } })
    expect(events).toEqual([{ name, payload: { currency: 'USD', items: [{ productId: line.productId, variantId: line.skuId, name: 'Winter gloves', variant: 'Black / M', price: 19.95, quantity }] } }])
  })
  it('aggregates split lines for the same variant and uses discounted weighted unit value', () => {
    const events = buildCartMutationEvents({ before: [line], after: [{ ...line, quantity: 2, lineTotal: 20 }, { ...line, id: 'line-2', quantity: 2, lineTotal: 40 }], intent: { type: 'add', variantIds: [line.skuId] } })
    expect(events[0]?.payload.items).toEqual([expect.objectContaining({ quantity: 3, price: 15 })])
  })
  it('removes the old variant before adding the replacement, excluding unrelated stock corrections', () => {
    const replacement = { ...line, skuId: 'gid://shopify/ProductVariant/21', price: 25 }
    const unrelated = { ...line, skuId: 'gid://shopify/ProductVariant/22', quantity: 5 }
    const events = buildCartMutationEvents({ before: [line, unrelated], after: [replacement, { ...unrelated, quantity: 1 }], intent: { type: 'replace', variantIds: [line.skuId, replacement.skuId] } })
    expect(events.map(event => [event.name, event.payload.items[0]?.variantId, event.payload.items[0]?.quantity])).toEqual([['remove_from_cart', line.skuId, 1], ['add_to_cart', replacement.skuId, 1]])
  })
  it('ignores unchanged quantities, including repricing', () => {
    expect(buildCartMutationEvents({ before: [line], after: [{ ...line, price: 30 }], intent: { type: 'quantity', variantIds: [line.skuId] } })).toEqual([])
  })
  it('rejects mixed currencies even on unrelated lines and market currency changes', () => {
    for (const before of [[line], [{ ...line, currency: 'EUR' }]]) {
      expect(buildCartMutationEvents({ before, after: [{ ...line, quantity: 3 }, { ...line, skuId: 'other', currency: 'EUR' }], intent: { type: 'add', variantIds: [line.skuId] } })).toEqual([])
    }
  })
  it('uses the removed snapshot discount price and omits cart IDs and URLs from view payloads', () => {
    const discounted = { ...line, quantity: 2, lineTotal: 20 }
    const events = buildCartMutationEvents({ before: [discounted], after: [], intent: { type: 'remove', variantIds: [line.skuId] } })
    expect(events[0]?.payload.items[0]).toMatchObject({ price: 10, quantity: 2 })
    expect(buildCartAnalyticsPayload([discounted])).toEqual({ currency: 'USD', items: [{ productId: line.productId, variantId: line.skuId, name: line.title, variant: line.variant, price: 10, quantity: 2 }] })
    expect(buildCartAnalyticsPayload([])).toBeNull()
    expect(buildCartAnalyticsPayload([{ ...line, quantity: 0 }])).toBeNull()
  })
})
