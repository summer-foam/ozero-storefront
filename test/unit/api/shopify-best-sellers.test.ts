import { afterEach, describe, expect, it, vi } from 'vitest'
import { getShopifyBestSellers } from '../../../services/api/shopify'

afterEach(() => vi.unstubAllGlobals())

describe('Shopify Best Sellers API', () => {
  const context = { country: 'JP', language: 'ja-JP' }

  it('returns the collection page in the requested market', async () => {
    const collection = { products: [{ id: 'curated' }], pageInfo: { hasNextPage: true, endCursor: 'manual-next' } }
    const fetch = vi.fn().mockResolvedValue({ collection })
    vi.stubGlobal('$fetch', fetch)

    await expect(getShopifyBestSellers({ first: 8 }, context)).resolves.toEqual({ ...collection, source: 'collection' })
    expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/shopify/catalog', { method: 'GET', query: {
      operation: 'best-sellers', first: 8, country: 'JP', language: 'JA',
    } })
  })

  it('uses the storewide ranking for a pinned products cursor', async () => {
    const page = { products: [{ id: 'automatic' }], pageInfo: { hasNextPage: false } }
    const fetch = vi.fn().mockResolvedValue(page)
    vi.stubGlobal('$fetch', fetch)

    await expect(getShopifyBestSellers({ source: 'products', after: 'automatic-next' }, context)).resolves.toEqual({ ...page, source: 'products' })
    expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/shopify/catalog', { method: 'GET', query: {
      operation: 'products', first: 12, after: 'automatic-next', sortKey: 'BEST_SELLING', country: 'JP', language: 'JA',
    } })
  })

  it('reports a missing collection while continuing a pinned collection cursor', async () => {
    const fetch = vi.fn().mockResolvedValue({ collection: null })
    vi.stubGlobal('$fetch', fetch)

    await expect(getShopifyBestSellers({ source: 'collection', after: 'manual-next' }, context)).rejects.toThrow('collection is unavailable')
    expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/shopify/catalog', { method: 'GET', query: {
      operation: 'best-sellers', first: 12, after: 'manual-next', country: 'JP', language: 'JA',
    } })
  })
})
