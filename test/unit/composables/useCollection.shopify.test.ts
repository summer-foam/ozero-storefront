// @vitest-environment nuxt
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { useCollection } from '../../../composables/useCollection'
import type { ShopifyCollectionResponse } from '../../../services/api/shopify'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('~~/services/api/shopify', () => ({ getShopifyCollectionByHandle: mocks.get }))
let scope = effectScope()
const spec = { maxPrice: 90, facets: [{ id: '5', name: 'Color', values: [{ id: '12', label: 'Sand', swatch: '#d2b48c', type: 1 }] }] }
function response(offset = 0, first = 12, totalCount = 267): ShopifyCollectionResponse {
  const size = Math.min(first, totalCount - offset)
  return {
    collection: { handle: 'men', title: 'Men', description: '', image: '' }, spec, totalCount,
    products: Array.from({ length: size }, (_, i) => ({ id: String(offset + i), slug: `glove-${offset + i}`, title: 'Glove', price: 20, currency: 'USD', image: '', available: true })),
    pageInfo: { hasNextPage: offset + size < totalCount, hasPreviousPage: offset > 0, endCursor: String(offset + size) },
  }
}
async function setup() {
  const collection = await scope.run(() => useCollection(ref('men')))!
  await expect.poll(() => collection.pending.value).toBe(false)
  return collection
}

describe('Shopify collection filters and pagination', () => {
  beforeEach(async () => {
    useRuntimeConfig().public.useMock = false
    scope = effectScope()
    clearNuxtData()
    await useRouter().push('/collections/men')
    mocks.get.mockReset().mockImplementation(async (_handle, options) => response(Number(options.after ?? 0), options.first))
  })
  afterEach(() => { scope.stop(); vi.restoreAllMocks() })

  it('exposes specifications and the collection total while loading only one product page', async () => {
    const collection = await setup()
    expect(collection.spec.value).toEqual(spec)
    expect(collection.totalCount.value).toBe(267)
    expect(collection.products.value).toHaveLength(12)
    expect(collection.pageCount.value).toBe(23)
    await collection.loadMore()
    await expect.poll(() => collection.products.value.length).toBe(24)
    expect(mocks.get).toHaveBeenLastCalledWith('men', expect.objectContaining({ first: 12, after: '12' }), expect.anything())
  })

  it('applies old specification links together with price, availability and newest sorting', async () => {
    await useRouter().push({ path: '/collections/men', query: { spec_5: '12', spec_6: '22', price: '10-40', availability: 'in-stock', sort: 'newest' } })
    const collection = await setup()
    expect(mocks.get).toHaveBeenCalledWith('men', expect.objectContaining({
      first: 12, sortKey: 'CREATED', reverse: true,
      filters: [{ variantOption: { name: 'Color', value: 'Sand' } }, { variantOption: { name: 'Size', value: 'M' } }, { price: { min: 10, max: 40 } }, { available: true }],
    }), expect.anything())
    expect(collection.totalCount.value).toBe(267)
    // Availability must not prefetch the complete catalog or stop after two pages.
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })

  it('restores deep links past 250 products by following cursors', async () => {
    await useRouter().push({ path: '/collections/men', query: { page: '22' } })
    const collection = await setup()
    expect(collection.products.value).toHaveLength(264)
    expect(mocks.get).toHaveBeenLastCalledWith('men', expect.objectContaining({ first: 12, after: '252' }), expect.anything())
    await collection.loadMore()
    await expect.poll(() => collection.products.value.length).toBe(267)
    expect(collection.hasMore.value).toBe(false)
  })

  it('keeps existing results on append failure and retries the same cursor', async () => {
    const collection = await setup()
    mocks.get.mockRejectedValueOnce(new Error('network error'))
    await collection.loadMore()
    expect(collection.products.value).toHaveLength(12)
    expect(collection.loadMoreError.value).toBeTruthy()
    await collection.loadMore()
    await expect.poll(() => collection.products.value.length).toBe(24)
    expect(collection.loadMoreError.value).toBeNull()
  })
})
