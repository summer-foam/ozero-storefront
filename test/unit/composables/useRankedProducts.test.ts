// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, ref } from 'vue'
import type { RawProduct } from '../../../services/adapters/product.adapter'
import type { ShopifyProductListResponse } from '../../../services/api/shopify'
import { useRankedProducts } from '../../../composables/useRankedProducts'

const mocks = vi.hoisted(() => ({
  getProducts: vi.fn(),
  getBestSellers: vi.fn(),
  getNewArrivals: vi.fn(),
}))

vi.mock('~~/services/api/shopify', async (importOriginal) => ({
  ...await importOriginal<typeof import('~~/services/api/shopify')>(),
  getShopifyProducts: mocks.getProducts,
}))

vi.mock('~~/services/mock/home-api.mock', () => ({
  getBestSellers: mocks.getBestSellers,
  getNewArrivals: mocks.getNewArrivals,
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

async function setup(kind: 'best-sellers' | 'new-arrivals') {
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
    mocks.getBestSellers.mockReset().mockResolvedValue([])
    mocks.getNewArrivals.mockReset().mockResolvedValue([])
    clearNuxtData()
    await useRouter().push('/best-sellers')
  })

  afterEach(() => {
    scope.stop()
    vi.restoreAllMocks()
  })

  it('loads and appends Shopify best sellers in authoritative order', async () => {
    const result = await setup('best-sellers')

    expect(mocks.getProducts).toHaveBeenCalledWith(
      { first: 12, sortKey: 'BEST_SELLING' },
      { country: 'US', language: 'en-US' },
    )
    expect(result.products.value).toHaveLength(12)
    expect(result.totalCount.value).toBeUndefined()

    await result.loadMore()

    expect(mocks.getProducts).toHaveBeenLastCalledWith(
      { first: 12, after: '12', sortKey: 'BEST_SELLING' },
      { country: 'US', language: 'en-US' },
    )
    expect(result.products.value).toHaveLength(24)
    expect(result.totalCount.value).toBe(24)
    expect(useRouter().currentRoute.value.query.page).toBe('2')
  })

  it('requests Shopify new arrivals by creation time descending', async () => {
    await useRouter().push('/new-arrivals')

    await setup('new-arrivals')

    expect(mocks.getProducts).toHaveBeenCalledWith(
      { first: 12, sortKey: 'CREATED_AT', reverse: true },
      { country: 'US', language: 'en-US' },
    )
  })

  it('restores a paginated ranking link by following Shopify cursors', async () => {
    await useRouter().push('/best-sellers?page=2')

    const result = await setup('best-sellers')

    expect(mocks.getProducts).toHaveBeenCalledTimes(2)
    expect(result.products.value).toHaveLength(24)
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
  })
})
