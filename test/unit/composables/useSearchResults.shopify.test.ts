// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref } from 'vue'
import { useSearchResults } from '../../../composables/useSearchResults'
import type { ShopifySearchResponse } from '../../../services/api/shopify'

const mocks = vi.hoisted(() => ({ search: vi.fn() }))
vi.mock('~~/services/api/shopify', () => ({ searchShopifyProducts: mocks.search }))
let country = ref('US')
let language = ref('en-US')
mockNuxtImport('useStorefrontMarket', () => () => ({
  countryCode: country,
  language,
  currency: computed(() => country.value === 'JP' ? 'JPY' : 'USD'),
  market: computed(() => ({ country: country.value, language: language.value })),
  cacheKey: (scope: string) => `${scope}:${language.value}:USD`,
}))

function response(offset = 0, totalCount = 27): ShopifySearchResponse {
  const size = Math.min(12, totalCount - offset)
  return {
    products: Array.from({ length: size }, (_, index) => ({
      id: String(offset + index + 1), slug: `glove-${offset + index + 1}`,
      title: 'Glove', image: '', price: 10, currency: 'USD', available: true,
    })),
    totalCount,
    pageInfo: { hasNextPage: offset + size < totalCount, hasPreviousPage: offset > 0, endCursor: String(offset + size) },
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

let scope = effectScope()
function setup(keyword = ref('glove')) {
  return scope.run(() => useSearchResults(keyword))!
}
async function settled(results: ReturnType<typeof setup>, count: number) {
  await expect.poll(() => results.products.value.length).toBe(count)
  await expect.poll(() => results.pending.value).toBe(false)
}

describe('Shopify search results', () => {
  beforeEach(async () => {
    useRuntimeConfig().public.useMock = false
    scope = effectScope()
    country = ref('US')
    language = ref('en-US')
    clearNuxtData()
    clearNuxtState()
    await useRouter().push('/search/glove')
    mocks.search.mockReset().mockImplementation(async (_keyword, options) => response(Number(options.after ?? 0)))
  })
  afterEach(() => { scope.stop(); vi.restoreAllMocks() })

  it('uses real totalCount and requests only the next cursor page', async () => {
    const results = setup()
    await settled(results, 12)
    expect(results.totalCount.value).toBe(27)
    await results.loadMore()
    await settled(results, 24)
    expect(mocks.search).toHaveBeenCalledTimes(2)
    expect(mocks.search).toHaveBeenLastCalledWith('glove', { first: 12, after: '12' }, { country: 'US', language: 'en-US' })
    await results.loadMore()
    await settled(results, 27)
    expect(results.hasMore.value).toBe(false)
    await results.loadMore()
    expect(mocks.search).toHaveBeenCalledTimes(3)
  })

  it('continues past both 250 products and 50 interactive pages', async () => {
    mocks.search.mockImplementation(async (_keyword, options) => response(Number(options.after ?? 0), 615))
    const results = setup()
    await settled(results, 12)
    for (let page = 2; page <= 52; page++) {
      await results.loadMore()
      await settled(results, Math.min(page * 12, 615))
    }
    expect(mocks.search).toHaveBeenCalledTimes(52)
    expect(new Set(results.products.value.map(product => product.id)).size).toBe(615)
    expect(results.hasMore.value).toBe(false)
  }, 20000)

  it('keeps successful pages on failure and retries only the failed cursor', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const results = setup()
    await settled(results, 12)
    mocks.search.mockRejectedValueOnce(new Error('private upstream failure'))
    await results.loadMore()
    await expect.poll(() => results.appendError.value).toBe('Unable to load more results.')
    expect(results.products.value).toHaveLength(12)
    expect(results.totalCount.value).toBe(27)
    expect(results.initialError.value).toBe('')
    await results.retry()
    await settled(results, 24)
    expect(mocks.search.mock.calls.map(call => call[1])).toEqual([{ first: 12 }, { first: 12, after: '12' }, { first: 12, after: '12' }])
    expect(results.appendError.value).toBe('')
  })

  it('restores a deep link sequentially and reuses pages on back/forward', async () => {
    await useRouter().push('/search/glove?page=3&source=header')
    const results = setup()
    await settled(results, 27)
    expect(mocks.search.mock.calls.map(call => call[1].after)).toEqual([undefined, '12', '24'])
    await useRouter().push('/search/glove?page=1&source=header')
    await settled(results, 12)
    await results.loadMore()
    await settled(results, 24)
    expect(useRoute().query.source).toBe('header')
    expect(mocks.search).toHaveBeenCalledTimes(3)
  })

  it('bounds an initial deep link at 50 pages but still allows loading more', async () => {
    await useRouter().push('/search/glove?page=1000000')
    mocks.search.mockImplementation(async (_keyword, options) => response(Number(options.after ?? 0), 615))
    const results = setup()
    await settled(results, 600)
    expect(mocks.search).toHaveBeenCalledTimes(50)
    expect(results.hasMore.value).toBe(true)
    await results.loadMore()
    await settled(results, 612)
  })

  it('prevents duplicate load-more and retry requests while appending', async () => {
    const results = setup()
    await settled(results, 12)
    const next = deferred<ShopifySearchResponse>()
    mocks.search.mockReturnValueOnce(next.promise)
    const firstClick = results.loadMore()
    void results.loadMore()
    await firstClick
    await expect.poll(() => mocks.search.mock.calls.length).toBe(2)
    void results.loadMore()
    void results.retry()
    await nextTick()
    expect(mocks.search).toHaveBeenCalledTimes(2)
    next.resolve(response(12))
    await settled(results, 24)
  })

  it.each(['keyword', 'country', 'language'])('resets pagination on %s changes and ignores an old append response', async (change) => {
    const keyword = ref('glove')
    const results = setup(keyword)
    await settled(results, 12)
    const old = deferred<ShopifySearchResponse>()
    mocks.search.mockReturnValueOnce(old.promise)
    await results.loadMore()
    await expect.poll(() => mocks.search.mock.calls.length).toBe(2)
    const fresh = deferred<ShopifySearchResponse>()
    mocks.search.mockReturnValueOnce(fresh.promise)
    if (change === 'keyword') keyword.value = 'winter'
    else if (change === 'country') country.value = 'CA'
    else language.value = 'ja-JP'
    await expect.poll(() => mocks.search.mock.calls.length).toBe(3)
    expect(results.products.value).toEqual([])
    expect(mocks.search.mock.calls[2]![1]).toEqual({ first: 12 })
    fresh.resolve(response(0, 5))
    await settled(results, 5)
    old.resolve(response(12))
    await nextTick()
    expect(results.products.value).toHaveLength(5)
    expect(results.totalCount.value).toBe(5)
    expect(results.page.value).toBe(1)
  })

  it('reports a retryable first-page failure separately', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.search.mockRejectedValueOnce(new Error('failure'))
    const results = setup()
    await expect.poll(() => results.initialError.value).toBe('Unable to load search results.')
    expect(results.appendError.value).toBe('')
    await results.retry()
    await settled(results, 12)
    expect(results.initialError.value).toBe('')
  })

  it('deduplicates overlapping products without using their count as the total', async () => {
    const results = setup()
    await settled(results, 12)
    const second = response(12)
    second.products[0] = response().products[11]!
    mocks.search.mockResolvedValueOnce(second)
    await results.loadMore()
    await settled(results, 23)
    expect(results.totalCount.value).toBe(27)
    await results.loadMore()
    await settled(results, 26)
    expect(mocks.search.mock.calls[2]![1].after).toBe('24')
  })

  it('retains pages during direct-link restoration failure and resumes at the failed cursor', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await useRouter().push('/search/glove?page=3')
    mocks.search.mockResolvedValueOnce(response()).mockRejectedValueOnce(new Error('failure'))
    const results = setup()
    await expect.poll(() => results.appendError.value).toBe('Unable to load more results.')
    expect(results.products.value).toHaveLength(12)
    await results.retry()
    await settled(results, 27)
    expect(mocks.search.mock.calls.map(call => call[1].after)).toEqual([undefined, '12', '12', '24'])
  })

  it('fails locally for a non-advancing cursor instead of looping or dropping pages', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const results = setup()
    await settled(results, 12)
    const second = response(12)
    second.pageInfo.endCursor = '12'
    mocks.search.mockResolvedValueOnce(second)
    await results.loadMore()
    await expect.poll(() => results.appendError.value).toBe('Unable to load more results.')
    expect(results.products.value).toHaveLength(12)
    await results.retry()
    await settled(results, 24)
  })

  it('hydrates cached cursor pages without refetching and appends from the serialized cursor', async () => {
    const nuxt = useNuxtApp()
    const wasHydrating = nuxt.isHydrating
    const key = JSON.stringify(['shopify-search', 'glove', 'US', 'en-US', 'USD'])
    nuxt.payload.data[key] = { key, pages: [response()], initialError: '', appendError: '' }
    nuxt.isHydrating = true
    try {
      const results = setup()
      await settled(results, 12)
      expect(mocks.search).not.toHaveBeenCalled()
      nuxt.isHydrating = false
      await results.loadMore()
      await settled(results, 24)
      expect(mocks.search).toHaveBeenCalledTimes(1)
      expect(mocks.search.mock.calls[0]![1].after).toBe('12')
    } finally {
      nuxt.isHydrating = wasHydrating
    }
  })
})
