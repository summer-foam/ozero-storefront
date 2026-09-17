import { describe, expect, it } from 'vitest'
import { resolveWishlistProducts } from '~~/services/shopify/wishlist-products'

describe('wishlist product resolution', () => {
  it('preserves saved order, adapts prices and retains unavailable IDs for removal', async () => {
    const ids = [1, 2, 3].map(id => `gid://shopify/Product/${id}`)
    const client = { async query<T>(_query: string, variables: Record<string, unknown>): Promise<T> {
      expect(variables.country).toBe('JP')
      expect(variables.language).toBe('JA')
      return { nodes: [null, { id: ids[2], handle: 'three', title: 'Three', priceRange: { minVariantPrice: { amount: '1200', currencyCode: 'JPY' } } }, { id: ids[0], handle: 'one' }] } as T
    } }
    const result = await resolveWishlistProducts(ids, client, { country: 'JP', language: 'JA' })
    expect(result.products.map(value => value.id)).toEqual([ids[0], ids[2]])
    expect(result.products[1]).toMatchObject({ price: 1200, currency: 'JPY' })
    expect(result.unavailableIds).toEqual([ids[1]])
  })
})
