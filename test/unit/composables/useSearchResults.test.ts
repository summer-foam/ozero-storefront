// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, type Ref } from 'vue'
import type { Router } from 'vue-router'
import { useSearchResults } from '../../../composables/useSearchResults'

const searchMocks = vi.hoisted(() => ({
  searchProducts: vi.fn<(body: { keyWord: string; pageIndex: number; pageSize: number }, currency: string) => Promise<unknown>>(),
}))

mockNuxtImport('searchProducts', () => searchMocks.searchProducts)

let currency: Ref<string>
mockNuxtImport('useCurrency', () => () => ({ currency }))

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

describe('useSearchResults', () => {
  let routerPush: ReturnType<typeof vi.spyOn<Router, 'push'>> | undefined

  beforeEach(async () => {
    routerPush?.mockRestore()
    vi.clearAllMocks()
    await clearNuxtData()
    await clearNuxtState()
    currency = ref('USD')
    searchMocks.searchProducts.mockImplementation(async (body) => response(body.pageIndex))
    await useRouter().push({ path: '/search/winter', query: {} })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
  })

  it('loads and accumulates each requested page in order', async () => {
    routerPush?.mockRestore()
    await useRouter().push({ path: '/search/winter', query: { page: '2' } })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)

    const results = useSearchResults(ref('winter'))
    await expect.poll(() => results.products.value.length).toBe(2)

    expect(searchMocks.searchProducts).toHaveBeenNthCalledWith(1, {
      keyWord: 'winter', pageIndex: 1, pageSize: 12,
    }, 'USD')
    expect(searchMocks.searchProducts).toHaveBeenNthCalledWith(2, {
      keyWord: 'winter', pageIndex: 2, pageSize: 12,
    }, 'USD')
    expect(results.products.value.map(product => product.slug)).toEqual(['glove-1', 'glove-2'])
    expect(results.blogPosts.value.map(post => post.slug)).toEqual(['winter-care'])
    expect(results.eventId.value).toBe('winter-event')
    expect(results.totalCount.value).toBe(3)
    expect(results.pageCount.value).toBe(3)
    expect(results.hasMore.value).toBe(true)
  })

  it('retains prior products when a later page fails', async () => {
    routerPush?.mockRestore()
    await useRouter().push({ path: '/search/winter', query: { page: '2' } })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
    searchMocks.searchProducts.mockImplementation(async (body) => {
      if (body.pageIndex === 2) throw new Error('page two offline')
      return response(body.pageIndex)
    })

    const results = useSearchResults(ref('append-error'))
    await expect.poll(() => results.appendError.value).toBe('page two offline')

    expect(results.products.value.map(product => product.slug)).toEqual(['glove-1'])
    expect(results.initialError.value).toBe('')
  })

  it('exposes an initial error when the first page fails', async () => {
    searchMocks.searchProducts.mockRejectedValueOnce(new Error('search unavailable'))

    const results = useSearchResults(ref('initial-error'))
    await expect.poll(() => results.initialError.value).toBe('search unavailable')

    expect(results.products.value).toEqual([])
    expect(results.appendError.value).toBe('')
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
})
