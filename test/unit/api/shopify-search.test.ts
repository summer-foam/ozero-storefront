import { afterEach, describe, expect, it, vi } from 'vitest'
import { getShopifySearchDiscovery, searchShopifyProducts } from '../../../services/api/shopify'

afterEach(() => vi.unstubAllGlobals())

describe('Shopify search API', () => {
  it('forwards the cursor and market context and preserves the total', async () => {
    const result = { products: [], totalCount: 301, pageInfo: { hasNextPage: true, endCursor: 'next' } }
    const fetch = vi.fn().mockResolvedValue(result)
    vi.stubGlobal('$fetch', fetch)
    expect(await searchShopifyProducts('glove', { first: 12, after: 'cursor' }, { country: 'jp', language: 'ja-JP' })).toEqual(result)
    expect(fetch).toHaveBeenCalledWith('/api/shopify/catalog', { method: 'GET', query: {
      operation: 'search', query: 'glove', first: 12, after: 'cursor', country: 'JP', language: 'JA',
    } })
  })

  it('loads eight shared recommendations for the full page and compact drawer', async () => {
    const products = Array.from({ length: 8 }, (_, id) => ({ id: String(id) }))
    const fetch = vi.fn().mockImplementation(async (url: string) => url === '/api/shopify/search-terms'
      ? { words: ['Winter Gloves', 'Work Gloves'] }
      : { products })
    vi.stubGlobal('$fetch', fetch)
    expect(await getShopifySearchDiscovery({ country: 'US', language: 'en-US' })).toEqual({ words: ['Winter Gloves', 'Work Gloves'], products })
    expect(fetch).toHaveBeenCalledWith('/api/shopify/catalog', { method: 'GET', query: {
      operation: 'products', first: 8, sortKey: 'BEST_SELLING', country: 'US', language: 'EN',
    } })
  })
})
