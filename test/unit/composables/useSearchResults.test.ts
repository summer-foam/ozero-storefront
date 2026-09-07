// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref, type Ref } from 'vue'
import type { Router } from 'vue-router'
import { useSearchResults } from '../../../composables/useSearchResults'

const searchMocks = vi.hoisted(() => ({
  createSearchApi: vi.fn(),
  searchProducts: vi.fn<(body: { keyWord: string; pageIndex: number; pageSize: number }) => Promise<unknown>>(),
}))

mockNuxtImport('createSearchApi', () => searchMocks.createSearchApi)

let marketLocale: Ref<'en' | 'ja'>
mockNuxtImport('useStorefrontMarket', () => () => ({
  market: computed(() => ({ locale: marketLocale.value })),
  cacheKey: (scope: string) => marketLocale.value === 'ja'
    ? `${scope}:ja-JP:JPY`
    : `${scope}:en-US:USD`,
}))

function response(page: number) {
  return {
    models: {
      productModels: [{
        id: page,
        keyName: `glove-${page}`,
        productName: `Glove ${page}`,
        coverImage: `/glove-${page}.jpg`,
        sellingPrice: page * 10,
        currencyName: 'USD',
      }],
      totalCount: 3,
      pageCount: 3,
    },
    blogModels: {
      models: page === 1 ? [{ id: 'blog-1', keyName: 'winter-care', title: 'Winter Care' }, { id: 'invalid' }] : [],
      totalCount: 1,
      pageCount: 1,
    },
    eventId: page === 1 ? 'winter-event' : '',
  }
}

function paginatedGloveResponse(page: number) {
  const firstProduct = page === 1 ? 1 : 13
  const productCount = page === 1 ? 12 : 3
  return {
    models: {
      productModels: Array.from({ length: productCount }, (_, index) => {
        const id = firstProduct + index
        return {
          id,
          keyName: `glove-${id}`,
          productName: `Glove ${id}`,
          coverImage: `/glove-${id}.jpg`,
          sellingPrice: id * 10,
          currencyName: 'USD',
        }
      }),
      totalCount: 15,
      pageCount: 2,
    },
    blogModels: {
      models: [],
      totalCount: 0,
      pageCount: 0,
    },
    eventId: 'glove-event',
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

describe('useSearchResults', () => {
  let routerPush: ReturnType<typeof vi.spyOn<Router, 'push'>> | undefined

  beforeEach(async () => {
    routerPush?.mockRestore()
    vi.clearAllMocks()
    await clearNuxtData()
    await clearNuxtState()
    marketLocale = ref('en')
    searchMocks.searchProducts.mockImplementation(async (body) => response(body.pageIndex))
    searchMocks.createSearchApi.mockReturnValue({
      searchProducts: searchMocks.searchProducts,
    })
    await useRouter().push({ path: '/search/winter', query: {} })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('loads and accumulates each requested page in order', async () => {
    routerPush?.mockRestore()
    await useRouter().push({ path: '/search/winter', query: { page: '2' } })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
    searchMocks.searchProducts.mockImplementation(async (body) => paginatedGloveResponse(body.pageIndex))

    const results = useSearchResults(ref('winter'))
    await expect.poll(() => results.products.value.length).toBe(15)

    expect(searchMocks.searchProducts).toHaveBeenNthCalledWith(1, {
      keyWord: 'winter', pageIndex: 1, pageSize: 12,
    })
    expect(searchMocks.searchProducts).toHaveBeenNthCalledWith(2, {
      keyWord: 'winter', pageIndex: 2, pageSize: 12,
    })
    expect(results.products.value.map(product => product.slug)).toEqual(
      Array.from({ length: 15 }, (_, index) => `glove-${index + 1}`),
    )
    expect(results.blogPosts.value).toEqual([])
    expect(results.eventId.value).toBe('glove-event')
    expect(results.totalCount.value).toBe(15)
    expect(results.pageCount.value).toBe(2)
    expect(results.hasMore.value).toBe(false)
  })

  it('keeps Load more available until the final 3 products finish loading', async () => {
    const pageTwoResponse = deferred<ReturnType<typeof paginatedGloveResponse>>()
    searchMocks.searchProducts.mockImplementation(async (body) => {
      if (body.pageIndex === 2) return pageTwoResponse.promise
      return paginatedGloveResponse(body.pageIndex)
    })
    const results = useSearchResults(ref('glove'))
    await expect.poll(() => results.products.value.length).toBe(12)
    expect(results.hasMore.value).toBe(true)

    routerPush?.mockRestore()
    await useRouter().push({ path: '/search/glove', query: { page: '2' } })
    await expect.poll(() => searchMocks.searchProducts.mock.calls.some(([body]) =>
      body.keyWord === 'glove' && body.pageIndex === 2)).toBe(true)

    expect(results.products.value).toHaveLength(12)
    expect(results.hasMore.value).toBe(true)

    pageTwoResponse.resolve(paginatedGloveResponse(2))
    await expect.poll(() => results.products.value.length).toBe(15)

    expect(results.products.value.map(product => product.slug)).toEqual(
      Array.from({ length: 15 }, (_, index) => `glove-${index + 1}`),
    )
    expect(results.hasMore.value).toBe(false)
  })

  it.each([
    { reportedPageCount: 3, expectedRequests: 3 },
    { reportedPageCount: 100, expectedRequests: 50 },
  ])('bounds an oversized page restore at $reportedPageCount backend pages / $expectedRequests requests', async ({ reportedPageCount, expectedRequests }) => {
    routerPush?.mockRestore()
    await useRouter().push({ path: '/search/oversized', query: { page: '1000000' } })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
    searchMocks.searchProducts.mockImplementation(async (body) => {
      if (body.pageIndex > expectedRequests) throw new Error('requested beyond bounded depth')
      const raw = response(body.pageIndex)
      raw.models.totalCount = reportedPageCount * 12
      raw.models.pageCount = reportedPageCount
      return raw
    })

    const keyword = `oversized-${reportedPageCount}`
    const results = useSearchResults(ref(keyword))
    await expect.poll(() => results.pending.value).toBe(false)

    const matchingCalls = searchMocks.searchProducts.mock.calls.filter(([body]) => body.keyWord === keyword)
    expect(matchingCalls).toHaveLength(expectedRequests)
    expect(matchingCalls.at(-1)).toEqual([{
      keyWord: keyword, pageIndex: expectedRequests, pageSize: 12,
    }])
    expect(results.appendError.value).toBe('')
    expect(results.hasMore.value).toBe(false)
  })

  it('retains prior products when a later page fails', async () => {
    routerPush?.mockRestore()
    await useRouter().push({ path: '/search/winter', query: { page: '2' } })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
    let pageTwoAttempts = 0
    const cause = new Error('[nuxt] instance unavailable on page two')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    searchMocks.searchProducts.mockImplementation(async (body) => {
      if (body.pageIndex === 2 && pageTwoAttempts++ === 0) throw cause
      return paginatedGloveResponse(body.pageIndex)
    })

    const results = useSearchResults(ref('append-error'))
    await expect.poll(() => results.appendError.value).toBe('Unable to load more results.')

    expect(results.products.value).toHaveLength(12)
    expect(results.initialError.value).toBe('')
    expect(consoleError).toHaveBeenCalledWith('[search results] later page request failed', cause)

    await results.retry()

    expect(results.products.value).toHaveLength(15)
    expect(results.appendError.value).toBe('')
    expect(results.hasMore.value).toBe(false)
  })

  it('exposes an initial error when the first page fails', async () => {
    const cause = new Error('[nuxt] instance unavailable on first page')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    searchMocks.searchProducts.mockRejectedValueOnce(cause)

    const results = useSearchResults(ref('initial-error'))
    await expect.poll(() => results.initialError.value).toBe('Unable to load search results.')

    expect(results.products.value).toEqual([])
    expect(results.appendError.value).toBe('')
    expect(consoleError).toHaveBeenCalledWith('[search results] initial request failed', cause)
  })

  it('pushes the next page without dropping unrelated route query values', async () => {
    routerPush?.mockRestore()
    await useRouter().push({ path: '/search/winter', query: { page: '2', source: 'header' } })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
    const results = useSearchResults(ref('route-query'))
    await expect.poll(() => results.page.value).toBe(2)

    results.loadMore()

    expect(routerPush).toHaveBeenCalledWith({ query: { page: '3', source: 'header' } })
  })

  it('retries the active async-data request', async () => {
    const results = useSearchResults(ref('retry'))
    await expect.poll(() => results.products.value.length).toBe(1)

    const callsBeforeRetry = searchMocks.searchProducts.mock.calls.length

    await results.retry()

    expect(searchMocks.searchProducts).toHaveBeenCalledTimes(callsBeforeRetry + 1)
  })

  it('suppresses products from the previous route keyword while the new keyword loads', async () => {
    const nextResponse = deferred<ReturnType<typeof response>>()
    searchMocks.searchProducts.mockImplementation(async body =>
      body.keyWord === 'summer' ? nextResponse.promise : response(body.pageIndex))
    const routeKeyword = computed(() => String(useRoute().params.keyword ?? ''))
    const results = useSearchResults(routeKeyword)
    await expect.poll(() => results.products.value.map(product => product.slug)).toEqual(['glove-1'])

    routerPush?.mockRestore()
    await useRouter().push({ path: '/search/summer', query: {} })
    await expect.poll(() => searchMocks.searchProducts.mock.calls.some(([body]) => body.keyWord === 'summer')).toBe(true)
    await nextTick()
    const productsWhileLoading = results.products.value.map(product => product.slug)

    nextResponse.resolve(response(2))
    await expect.poll(() => results.products.value.map(product => product.slug)).toEqual(['glove-2'])
    expect(productsWhileLoading).toEqual([])
  })

  it('suppresses products from the previous market while the target market loads', async () => {
    const japaneseResponse = deferred<ReturnType<typeof response>>()
    searchMocks.searchProducts.mockImplementation(async body =>
      marketLocale.value === 'ja' ? japaneseResponse.promise : response(body.pageIndex))
    const results = useSearchResults(ref('market-change'))
    await expect.poll(() => results.products.value.map(product => product.slug)).toEqual(['glove-1'])

    const callsBeforeSwitch = searchMocks.searchProducts.mock.calls.length
    marketLocale.value = 'ja'
    await expect.poll(() => searchMocks.searchProducts.mock.calls.length).toBeGreaterThan(callsBeforeSwitch)
    await nextTick()
    const productsWhileLoading = results.products.value.map(product => product.slug)

    japaneseResponse.resolve(response(2))
    await expect.poll(() => results.products.value.map(product => product.slug)).toEqual(['glove-2'])
    expect(productsWhileLoading).toEqual([])
  })

  it('preserves accumulated products while only the requested page depth changes', async () => {
    const pageTwoResponse = deferred<ReturnType<typeof response>>()
    searchMocks.searchProducts.mockImplementation(async (body) => {
      if (body.pageIndex === 2) return pageTwoResponse.promise
      return response(body.pageIndex)
    })
    const results = useSearchResults(ref('page-change'))
    await expect.poll(() => results.products.value.map(product => product.slug)).toEqual(['glove-1'])

    routerPush?.mockRestore()
    await useRouter().push({ path: '/search/winter', query: { page: '2' } })
    await expect.poll(() => searchMocks.searchProducts.mock.calls.some(([body]) => body.pageIndex === 2)).toBe(true)
    const productsWhileLoading = results.products.value.map(product => product.slug)

    pageTwoResponse.resolve(response(2))
    await expect.poll(() => results.products.value.map(product => product.slug)).toEqual(['glove-1', 'glove-2'])
    expect(productsWhileLoading).toEqual(['glove-1'])
  })

  it('initializes the search API synchronously before async result requests', async () => {
    let setupActive = true
    searchMocks.createSearchApi.mockImplementation(() => {
      if (!setupActive) throw new Error('search API initialized after setup')
      return { searchProducts: searchMocks.searchProducts }
    })

    const results = useSearchResults(ref('setup-safe'))
    setupActive = false
    await expect.poll(() => results.products.value.length).toBe(1)

    expect(searchMocks.createSearchApi).toHaveBeenCalledTimes(1)
  })
})
