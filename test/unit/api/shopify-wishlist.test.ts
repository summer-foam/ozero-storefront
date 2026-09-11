import { afterEach, describe, expect, it, vi } from 'vitest'
import { getShopifyWishlistProducts } from '~~/services/api/wishlist'

afterEach(() => vi.unstubAllGlobals())
describe('wishlist market request adaptation', () => {
  it('maps storefront locale language tags to Shopify GraphQL language codes', async () => {
    const bodies: unknown[] = []
    vi.stubGlobal('$fetch', async (_url: string, options: { body: unknown }) => { bodies.push(options.body); return { products: [], unavailableIds: [] } })
    await getShopifyWishlistProducts([], { country: 'US', language: 'en-US' })
    await getShopifyWishlistProducts([], { country: 'JP', language: 'ja-JP' })
    expect(bodies).toEqual([{ productIds: [], country: 'US', language: 'EN' }, { productIds: [], country: 'JP', language: 'JA' }])
  })
})
