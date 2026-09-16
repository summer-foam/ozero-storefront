// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useProductReviews } from '../../../composables/useProductReviews'
import type { RawProductReviewsResponse } from '../../../services/adapters/review.adapter'
import type { ProductReviewsPage } from '../../../types/review'

const reviewApiMocks = vi.hoisted(() => ({
  getProductReviews: vi.fn<(params: { productId: string | number, pageIndex: number, pageSize: number }) => Promise<RawProductReviewsResponse>>(),
  getJudgeMeProductReviews: vi.fn<(params: { productId: string, pageIndex: number, pageSize: number }) => Promise<ProductReviewsPage>>(),
}))

const runtimeConfig = vi.hoisted(() => ({
  public: { useMock: true },
  app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' },
}))

mockNuxtImport('useRuntimeConfig', () => () => runtimeConfig)

vi.mock('../../../services/mock/review-api.mock', () => ({
  getProductReviews: reviewApiMocks.getProductReviews,
}))

vi.mock('../../../services/api/judge-me', () => ({
  getJudgeMeProductReviews: reviewApiMocks.getJudgeMeProductReviews,
}))

function response(pageIndex: number): RawProductReviewsResponse {
  return {
    avgRatings: '4.5',
    avgStarsNum: 4.5,
    reviewCount: 3,
    totalCount: 3,
    pageCount: 2,
    reviewResponses: pageIndex === 0
      ? [
          { id: 1, productId: 101, title: 'Warm', details: 'Warm and comfortable. The fit is perfect.', contactName: 'Maya', ratings: 5, createDate: '2026-01-01T00:00:00Z' },
          { id: 2, productId: 101, title: 'Good', details: 'Good grip and true to size.', contactName: 'Ren', ratings: 4, createDate: '2026-01-02T00:00:00Z' },
        ]
      : [
          { id: 3, productId: 101, title: 'Solid', details: 'Touchscreen works well.', contactName: 'Kai', ratings: 4, createDate: '2026-01-03T00:00:00Z' },
        ],
  }
}

describe('useProductReviews', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
    reviewApiMocks.getProductReviews.mockImplementation(async ({ pageIndex }) => response(pageIndex))
    runtimeConfig.public.useMock = true
  })

  it('uses Judge.me rather than the Tarbo review API outside mock mode', async () => {
    runtimeConfig.public.useMock = false
    reviewApiMocks.getJudgeMeProductReviews.mockResolvedValue({
      rating: { average: 4.5, count: 1 },
      distribution: [],
      reviews: [{
        id: '44', productId: '123', title: 'Warm', body: 'Warm and dry.', author: 'Maya',
        verifiedBuyer: true, rating: 5, helpfulCount: 0, media: [], createdAt: '2026-09-01T00:00:00Z',
      }],
      highlights: { summary: '', generatedFromReviews: false, themes: [] },
      pageIndex: 0,
      pageSize: 2,
      pageCount: 1,
      totalCount: 1,
      reviewCount: 1,
      hasMore: false,
    })

    const reviews = useProductReviews(ref('gid://shopify/Product/123'), { pageSize: 2 })

    await expect.poll(() => reviews.items.value.length).toBe(1)
    expect(reviewApiMocks.getJudgeMeProductReviews).toHaveBeenCalledWith({
      productId: 'gid://shopify/Product/123', pageIndex: 0, pageSize: 2, sort: 'newest',
    })
    expect(reviewApiMocks.getProductReviews).not.toHaveBeenCalled()
  })

  it('loads the first page and appends additional pages', async () => {
    const reviews = useProductReviews(ref(101), { pageSize: 2 })

    await expect.poll(() => reviews.items.value.length).toBe(2)
    expect(reviews.totalCount.value).toBe(3)
    expect(reviews.hasMore.value).toBe(true)
    expect(reviews.highlights.value?.fit?.label).toBe('True to size')

    await reviews.loadMore()

    expect(reviews.items.value.map(review => review.id)).toEqual(['1', '2', '3'])
    expect(reviews.hasMore.value).toBe(false)
    expect(reviewApiMocks.getProductReviews).toHaveBeenLastCalledWith({ productId: 101, pageIndex: 1, pageSize: 2 })
  })

  it('surfaces load errors and retries from the first page', async () => {
    reviewApiMocks.getProductReviews.mockRejectedValueOnce(new Error('network failed'))

    const reviews = useProductReviews(ref(101), { pageSize: 2 })

    await expect.poll(() => reviews.error.value).toBe('network failed')
    expect(reviews.items.value).toEqual([])

    await reviews.retry()

    expect(reviews.error.value).toBeNull()
    expect(reviews.items.value).toHaveLength(2)
  })

  it('does not request reviews when the product id is missing', async () => {
    const reviews = useProductReviews(ref(undefined), { pageSize: 2 })

    await new Promise(resolve => setTimeout(resolve, 0))

    expect(reviewApiMocks.getProductReviews).not.toHaveBeenCalled()
    expect(reviews.items.value).toEqual([])
    expect(reviews.hasMore.value).toBe(false)
  })

  it('ignores a stale response after the product changes', async () => {
    runtimeConfig.public.useMock = false
    let resolveFirst!: (page: ProductReviewsPage) => void
    const page = (productId: string): ProductReviewsPage => ({
      distribution: [], highlights: { summary: '', generatedFromReviews: false, themes: [] },
      reviews: [{ id: productId, productId, title: productId, body: '', author: 'A', verifiedBuyer: false, rating: 5, helpfulCount: 0, media: [], createdAt: '' }],
      pageIndex: 0, pageSize: 2, pageCount: 1, totalCount: 1, reviewCount: 1, hasMore: false,
    })
    reviewApiMocks.getJudgeMeProductReviews
      .mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve }))
      .mockResolvedValueOnce(page('202'))
    const productId = ref('101')
    const reviews = useProductReviews(productId, { pageSize: 2 })

    productId.value = '202'
    expect(reviews.items.value).toEqual([])
    await expect.poll(() => reviews.items.value[0]?.productId).toBe('202')
    resolveFirst(page('101'))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(reviews.items.value[0]?.productId).toBe('202')
  })

  it('reloads the first page with complete-result query parameters', async () => {
    runtimeConfig.public.useMock = false
    reviewApiMocks.getJudgeMeProductReviews.mockResolvedValue({
      distribution: [], highlights: { summary: '', generatedFromReviews: false, themes: [] }, reviews: [],
      pageIndex: 0, pageSize: 2, pageCount: 0, totalCount: 0, reviewCount: 0, hasMore: false,
    })
    const reviews = useProductReviews(ref('101'), { pageSize: 2 })
    await expect.poll(() => reviewApiMocks.getJudgeMeProductReviews.mock.calls.length).toBe(1)

    await reviews.setQuery({ search: ' warm ', rating: 5, sort: 'highest' })

    expect(reviewApiMocks.getJudgeMeProductReviews).toHaveBeenLastCalledWith({
      productId: '101', pageIndex: 0, pageSize: 2, search: 'warm', rating: 5, sort: 'highest',
    })

    await reviews.setQuery({ sort: 'lowest' })
    expect(reviewApiMocks.getJudgeMeProductReviews).toHaveBeenLastCalledWith({
      productId: '101', pageIndex: 0, pageSize: 2, search: 'warm', rating: 5, sort: 'lowest',
    })
  })
})
