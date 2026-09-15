import { describe, expect, it, vi } from 'vitest'
import { fetchShopifySizeGuide } from '~~/services/shopify/size-guide'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'

const node = { fields: Object.entries({ category: 'men', size: '26', height_min_cm: '190', weight_min_kg: '95' }).map(([key, value]) => ({ key, value })) }
describe('Shopify size guide service', () => {
  it('reads every page before adapting the table', async () => {
    const query = vi.fn().mockResolvedValueOnce({ metaobjects: { nodes: [], pageInfo: { hasNextPage: true, endCursor: 'next' } } })
      .mockResolvedValueOnce({ metaobjects: { nodes: [node], pageInfo: { hasNextPage: false } } })
    const result = await fetchShopifySizeGuide({ query } as StorefrontGraphqlClient)
    expect(result[0]!.rows[0]!.size).toBe(26)
    expect(query.mock.calls[1]![1]).toEqual({ after: 'next' })
  })
  it('rejects a broken cursor and propagates upstream failures', async () => {
    const query = vi.fn().mockResolvedValue({ metaobjects: { nodes: [], pageInfo: { hasNextPage: true, endCursor: 'same' } } })
    await expect(fetchShopifySizeGuide({ query } as StorefrontGraphqlClient)).rejects.toThrow('cursor')
    await expect(fetchShopifySizeGuide({ query: vi.fn().mockRejectedValue(new Error('offline')) } as StorefrontGraphqlClient)).rejects.toThrow('offline')
  })
})
