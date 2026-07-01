// @vitest-environment nuxt

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useProductReviews } from '../../../composables/useProductReviews'
import type { RawProductReviewsResponse } from '../../../services/adapters/review.adapter'

const reviewApiMocks = vi.hoisted(() => ({
  getProductReviews: vi.fn<(params: { productId: string | number, pageIndex: number, pageSize: number }) => Promise<RawProductReviewsResponse>>(),
}))

vi.mock('../../../services/api/review', () => ({
  getProductReviews: reviewApiMocks.getProductReviews,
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
})
