// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref } from 'vue'
import { useCollection } from '../../../composables/useCollection'
import type { ShopifyCollectionResponse } from '../../../services/api/shopify'
import type { SpecData } from '../../../types/spec'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('~~/services/api/shopify', () => ({ getShopifyCollectionByHandle: mocks.get }))
let scope = effectScope()
let marketLocale = ref('en')
mockNuxtImport('useStorefrontMarket', () => () => ({
  locale: marketLocale,
  market: computed(() => ({ locale: marketLocale.value })),
  countryCode: computed(() => marketLocale.value === 'ko' ? 'KR' : 'US'),
  language: computed(() => marketLocale.value === 'ko' ? 'ko-KR' : 'en-US'),
  cacheKey: (...parts: string[]) => [...parts, marketLocale.value].join(':'),
}))
const spec: SpecData = { maxPrice: 90, facets: [
  { id: '5', name: 'Color', optionName: 'Color', values: [{ id: 'Black', label: 'Black' }, { id: 'Yellow', label: 'Yellow' }, { id: 'Black Gray', label: 'Black Gray' }] },
  { id: '6', name: 'Size', optionName: 'Size', values: [{ id: 'M', label: 'M' }, { id: 'XL', label: 'XL' }] },
] }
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
    marketLocale = ref('en')
    clearNuxtData()
    await useRouter().push('/collections/men')
    mocks.get.mockReset().mockImplementation(async (_handle, options) => response(Number(options.after ?? 0), options.first))
  })
  afterEach(() => { scope.stop(); vi.restoreAllMocks() })

  it('clears inherited filters and page depth on a market change and discards old append results', async () => {
    await useRouter().push({ path: '/collections/men', query: { spec_5: '12', availability: 'in-stock', page: '2' } })
    const collection = await setup()
    let release!: (value: ShopifyCollectionResponse) => void
    mocks.get.mockImplementationOnce(() => new Promise<ShopifyCollectionResponse>(resolve => { release = resolve }))
    const oldAppend = collection.loadMore()
    marketLocale.value = 'ko'
    await nextTick()
    await expect.poll(() => useRouter().currentRoute.value.path).toBe('/ko/collections/men')
    await expect.poll(() => collection.filters.value.page).toBe(1)
    expect(collection.filters.value.specs).toEqual({})
    expect(collection.filters.value.inStockOnly).toBeUndefined()
    release(response(24, 12))
    await oldAppend
    await expect.poll(() => collection.pending.value).toBe(false)
    expect(collection.products.value).toHaveLength(12)
    expect(collection.filters.value.page).toBe(1)
    expect(mocks.get).toHaveBeenCalledWith('men', expect.objectContaining({ first: 12 }), { country: 'KR', language: 'ko-KR' })
  })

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
    await useRouter().push({ path: '/collections/men', query: { spec_5: '11', spec_6: '22', price: '10-40', availability: 'in-stock', sort: 'newest' } })
    const collection = await setup()
    expect(collection.filters.value.specs).toEqual({ 5: ['Black'], 6: ['M'] })
    expect(mocks.get).toHaveBeenCalledWith('men', expect.objectContaining({
      first: 12, sortKey: 'CREATED', reverse: true,
      filters: [{ variantOption: { name: 'Color', value: 'Black' } }, { variantOption: { name: 'Size', value: 'M' } }, { price: { min: 10, max: 40 } }, { available: true }],
    }), expect.anything())
    expect(collection.totalCount.value).toBe(267)
    // Availability must not prefetch the complete catalog or stop after two pages.
    expect(mocks.get).toHaveBeenCalledTimes(2)
    await collection.update({ specs: { 6: ['M'] } })
    expect(useRouter().currentRoute.value.query.spec_5).toBeUndefined()
    expect(useRouter().currentRoute.value.query.spec_6).toBe('M')
  })

  it('retries a parallel product request only after an active colour filter discovers Colour', async () => {
    await useRouter().push('/collections/men?spec_5=Yellow,Black%20Gray&spec_6=XL')
    let completeMeta!: (value: ShopifyCollectionResponse) => void
    mocks.get.mockImplementationOnce(() => new Promise(resolve => { completeMeta = resolve }))
    mocks.get.mockRejectedValueOnce(new Error('Shopify collection option filter is not configured'))
    const loading = setup()
    await expect.poll(() => mocks.get.mock.calls.length).toBe(2)
    expect(mocks.get.mock.calls[1]?.[1].filters).toEqual([
      { variantOption: { name: 'Color', value: 'Yellow' } },
      { variantOption: { name: 'Color', value: 'Black Gray' } },
      { variantOption: { name: 'Size', value: 'XL' } },
    ])
    const metadata = response(0, 1)
    metadata.spec = { ...spec, facets: spec.facets.map(facet => facet.id === '5' ? { ...facet, optionName: 'Colour' } : facet) }
    completeMeta(metadata)
    const collection = await loading
    await expect.poll(() => collection.products.value.length).toBe(12)
    expect(collection.error.value).toBeFalsy()
    expect(collection.filters.value.specs).toEqual({ 5: ['Yellow', 'Black Gray'], 6: ['XL'] })
    expect(mocks.get).toHaveBeenCalledTimes(3)
    expect(mocks.get.mock.lastCall?.[1].filters).toEqual([
      { variantOption: { name: 'Colour', value: 'Yellow' } },
      { variantOption: { name: 'Colour', value: 'Black Gray' } },
      { variantOption: { name: 'Size', value: 'XL' } },
    ])
  })

  it('does not reload a size-only link when metadata uses Colour', async () => {
    await useRouter().push('/collections/men?spec_6=XL')
    const metadata = response(0, 1)
    metadata.spec = { ...spec, facets: spec.facets.map(facet => facet.id === '5' ? { ...facet, optionName: 'Colour' } : facet) }
    mocks.get.mockResolvedValueOnce(metadata)
    const collection = await setup()
    expect(collection.products.value).toHaveLength(12)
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
