// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, ref } from 'vue'
import type { RawProduct } from '../../../services/adapters/product.adapter'
import type { ShopifyProductListResponse } from '../../../services/api/shopify'
import { useRankedProducts } from '../../../composables/useRankedProducts'
import type { RankedProductKind } from '../../../utils/ranked-products'

const mocks = vi.hoisted(() => ({
  getProducts: vi.fn(),
  getRanking: vi.fn(),
  getCollectionProducts: vi.fn(),
  getBestSellers: vi.fn(),
  getNewArrivals: vi.fn(),
  getOnlyAtOzero: vi.fn(),
}))

vi.mock('~~/services/mock/home-api.mock', () => ({
  getBestSellers: mocks.getBestSellers,
  getNewArrivals: mocks.getNewArrivals,
  getOnlyAtOzero: mocks.getOnlyAtOzero,
}))

const market = ref('en')
mockNuxtImport('useStorefrontMarket', () => () => ({
  market: computed(() => ({ locale: market.value })),
  locale: market,
  countryCode: computed(() => 'US'),
  language: computed(() => 'en-US'),
  cacheKey: (...parts: string[]) => [...parts, market.value].join(':'),
}))

let scope = effectScope()

function response(offset: number, hasNextPage: boolean): ShopifyProductListResponse {
  return {
    products: Array.from({ length: 12 }, (_, index) => ({
      id: String(offset + index),
      slug: `glove-${offset + index}`,
      title: `Glove ${offset + index}`,
      image: '',
      price: 20,
      currency: 'USD',
      available: true,
    })),
    pageInfo: {
      hasNextPage,
      hasPreviousPage: offset > 0,
      endCursor: String(offset + 12),
    },
  }
}

async function setup(kind: RankedProductKind) {
  const result = await scope.run(() => useRankedProducts(kind))!
  await expect.poll(() => result.pending.value).toBe(false)
  return result
}

describe('useRankedProducts', () => {
  beforeEach(async () => {
    useRuntimeConfig().public.useMock = false
    scope = effectScope()
    market.value = 'en'
    mocks.getProducts.mockReset().mockImplementation(async options => response(Number(options.after ?? 0), !options.after))
    mocks.getRanking.mockReset().mockResolvedValue({ collection: null })
    mocks.getCollectionProducts.mockReset().mockResolvedValue({ collection: null })
    vi.stubGlobal('$fetch', vi.fn((_url, { query }) => {
      if (query.operation === 'collection-products') return mocks.getCollectionProducts(query)
      return query.operation === 'best-sellers' ? mocks.getRanking(query) : mocks.getProducts(query)
    }))
    mocks.getBestSellers.mockReset().mockResolvedValue([])
    mocks.getNewArrivals.mockReset().mockResolvedValue([])
    mocks.getOnlyAtOzero.mockReset().mockResolvedValue([])
    clearNuxtData()
    await useRouter().push('/best-sellers')
  })

  afterEach(() => {
    scope.stop()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('keeps appending the automatic ranking after falling back on the first page', async () => {
    const result = await setup('best-sellers')

    expect(mocks.getProducts).toHaveBeenCalledWith(
      { operation: 'products', first: 12, sortKey: 'BEST_SELLING', country: 'US', language: 'EN' },
    )
    expect(result.products.value).toHaveLength(12)
    expect(result.totalCount.value).toBeUndefined()

    await result.loadMore()

    expect(mocks.getProducts).toHaveBeenLastCalledWith(
      { operation: 'products', first: 12, after: '12', sortKey: 'BEST_SELLING', country: 'US', language: 'EN' },
    )
    expect(result.products.value).toHaveLength(24)
    expect(result.totalCount.value).toBe(24)
    expect(useRouter().currentRoute.value.query.page).toBe('2')
    expect(mocks.getRanking).toHaveBeenCalledTimes(1)
  })

  it.each([1, 2])('preserves manual order and collection cursors from page %i', async (page) => {
    const collectionPage = (offset: number, cursor: string | null) => {
      const result = response(offset, Boolean(cursor))
      return { collection: {
        products: result.products.reverse(),
        pageInfo: { ...result.pageInfo, endCursor: cursor },
      } }
    }
    mocks.getRanking
      .mockResolvedValueOnce(collectionPage(100, 'manual-2'))
      .mockResolvedValueOnce(collectionPage(112, 'manual-3'))
      .mockResolvedValueOnce(collectionPage(124, null))
    if (page > 1) await useRouter().push(`/best-sellers?page=${page}`)

    const result = await setup('best-sellers')

    expect(result.products.value).toHaveLength(12 * page)
    expect(result.products.value.slice(0, 2).map(product => product.id)).toEqual(['111', '110'])
    expect(result.totalCount.value).toBeUndefined()
    await result.loadMore()

    expect(mocks.getRanking.mock.calls.map(([query]) => query.after)).toEqual(page === 1
      ? [undefined, 'manual-2'] : [undefined, 'manual-2', 'manual-3'])
    expect(mocks.getRanking).toHaveBeenCalledWith({ operation: 'best-sellers', first: 12, country: 'US', language: 'EN' })
    expect(mocks.getProducts).not.toHaveBeenCalled()
    expect(result.products.value).toHaveLength(12 * (page + 1))
    expect(result.totalCount.value).toBe(page === 1 ? undefined : 36)
    expect(useRouter().currentRoute.value.query.page).toBe(String(page + 1))
  })

  it('keeps the current collection page and retries its cursor when Load More fails', async () => {
    mocks.getRanking
      .mockResolvedValueOnce({ collection: response(0, true) })
      .mockRejectedValueOnce(new Error('Collection unavailable'))
      .mockResolvedValueOnce({ collection: response(12, false) })
    const result = await setup('best-sellers')

    await result.loadMore()
    expect(result.products.value).toHaveLength(12)
    expect(result.loadMoreError.value).toBeTruthy()
    expect(useRouter().currentRoute.value.query.page).toBeUndefined()
    await result.loadMore()

    expect(result.products.value).toHaveLength(24)
    expect(result.loadMoreError.value).toBeNull()
    expect(mocks.getRanking.mock.calls.map(([query]) => query.after)).toEqual([undefined, '12', '12'])
    expect(mocks.getProducts).not.toHaveBeenCalled()
  })

  it('requests Shopify new arrivals by creation time descending', async () => {
    await useRouter().push('/new-arrivals')

    await setup('new-arrivals')

    expect(mocks.getProducts).toHaveBeenCalledWith(
      { operation: 'products', first: 12, sortKey: 'CREATED_AT', reverse: 'true', country: 'US', language: 'EN' },
    )
    expect(mocks.getRanking).not.toHaveBeenCalled()
  })

  it('paginates Only at OZERO using its collection cursor', async () => {
    mocks.getCollectionProducts.mockResolvedValueOnce({ collection: response(0, true) })
      .mockResolvedValueOnce({ collection: response(12, false) })
    await useRouter().push('/only-at-ozero')

    const result = await setup('only-at-ozero')
    await result.loadMore()

    expect(result.products.value).toHaveLength(24)
    expect(mocks.getCollectionProducts).toHaveBeenLastCalledWith({
      operation: 'collection-products', handle: 'only-at-ozero', first: 12, after: '12', country: 'US', language: 'EN',
    })
    expect(mocks.getProducts).not.toHaveBeenCalled()
  })

  it('reports a failed exclusive deep page without substituting unrelated products', async () => {
    mocks.getCollectionProducts.mockResolvedValueOnce({ collection: response(0, true) })
      .mockRejectedValueOnce(new Error('Collection unavailable'))
    await useRouter().push('/only-at-ozero?page=2')

    const result = await setup('only-at-ozero')

    expect(result.error.value?.message).toBe('Collection unavailable')
    expect(mocks.getProducts).not.toHaveBeenCalled()
    expect(mocks.getCollectionProducts).toHaveBeenCalledTimes(2)
  })

  it.each([false, true])('restores a fallback ranking from its own first page (collection failed mid-fetch: %s)', async (failedMidFetch) => {
    if (failedMidFetch) {
      mocks.getRanking.mockResolvedValueOnce({ collection: response(100, true) })
        .mockRejectedValueOnce(new Error('Collection unavailable'))
    }
    mocks.getProducts
      .mockResolvedValueOnce({ ...response(0, true), pageInfo: { hasNextPage: true, hasPreviousPage: false, endCursor: 'automatic-2' } })
      .mockResolvedValueOnce({ ...response(12, true), pageInfo: { hasNextPage: true, hasPreviousPage: true, endCursor: 'automatic-3' } })
      .mockResolvedValueOnce(response(24, false))
    await useRouter().push('/best-sellers?page=2')

    const result = await setup('best-sellers')

    expect(result.products.value.map(product => product.id)).toEqual(Array.from({ length: 24 }, (_, index) => String(index)))
    await result.loadMore()

    expect(mocks.getProducts.mock.calls.map(([query]) => [query.sortKey, query.after])).toEqual([
      ['BEST_SELLING', undefined], ['BEST_SELLING', 'automatic-2'], ['BEST_SELLING', 'automatic-3'],
    ])
    expect(result.products.value).toHaveLength(36)
    expect(result.hasMore.value).toBe(false)
  })

  it('uses the complete mock ranking and exposes its exact total', async () => {
    useRuntimeConfig().public.useMock = true
    const arrivals: RawProduct[] = [
      { id: 'old', productName: 'Old', createDate: '2026-01-01T00:00:00Z' },
      { id: 'new', productName: 'New', createDate: '2026-02-01T00:00:00Z' },
    ]
    mocks.getNewArrivals.mockResolvedValue(arrivals)

    const result = await setup('new-arrivals')

    expect(result.products.value.map(product => product.id)).toEqual(['new', 'old'])
    expect(result.totalCount.value).toBe(2)
    expect(result.hasMore.value).toBe(false)
    expect(mocks.getProducts).not.toHaveBeenCalled()
    expect(mocks.getRanking).not.toHaveBeenCalled()
  })

  it('uses the mock best sellers in fixture order without a Shopify request', async () => {
    useRuntimeConfig().public.useMock = true
    mocks.getBestSellers.mockResolvedValue([{ id: 2, productName: 'First' }, { id: 1, productName: 'Second' }])

    const result = await setup('best-sellers')

    expect(result.products.value.map(product => product.title)).toEqual(['First', 'Second'])
    expect(mocks.getProducts).not.toHaveBeenCalled()
    expect(mocks.getRanking).not.toHaveBeenCalled()
  })
})
