import { describe, expect, it } from 'vitest'
import { mapJudgeMeReviewsPage } from '~~/services/adapters/judge-me-review.adapter'

describe('Judge.me review adapter', () => {
  it('maps published review data, images, and per-star totals into the storefront review contract', () => {
    const page = mapJudgeMeReviewsPage({
      current_page: 2,
      per_page: 2,
      total: 5,
      reviews: [{
        id: 44,
        product_external_id: 123,
        title: 'Warm and durable',
        body: '<b>Excellent</b> grip in rain.',
        rating: 5,
        verified: 'buyer',
        created_at: '2026-09-01T12:00:00Z',
        reviewer: { name: 'Maya' },
        pictures: [
          { hidden: false, urls: { compact: 'https://cdn.judge.me/review.jpg' } },
          { hidden: true, urls: { compact: 'https://cdn.judge.me/hidden.jpg' } },
        ],
      }],
    }, { 5: 3, 4: 1, 3: 1, 2: 0, 1: 0 })

    expect(page.rating).toEqual({ average: 4.4, count: 5 })
    expect(page.distribution).toEqual([
      { stars: 5, count: 3, percentage: 60 },
      { stars: 4, count: 1, percentage: 20 },
      { stars: 3, count: 1, percentage: 20 },
      { stars: 2, count: 0, percentage: 0 },
      { stars: 1, count: 0, percentage: 0 },
    ])
    expect(page.reviews).toEqual([{
      id: '44',
      productId: '123',
      title: 'Warm and durable',
      body: 'Excellent grip in rain.',
      author: 'Maya',
      verifiedBuyer: true,
      rating: 5,
      helpfulCount: 0,
      media: [{ url: 'https://cdn.judge.me/review.jpg', type: 'image' }],
      createdAt: '2026-09-01T12:00:00Z',
    }])
    expect(page.pageIndex).toBe(1)
    expect(page.pageCount).toBe(3)
    expect(page.hasMore).toBe(true)
  })

  it('keeps global rating math separate from a filtered result total', () => {
    const page = mapJudgeMeReviewsPage({ current_page: 1, per_page: 6, total: 1, reviews: [] }, { 5: 10, 4: 0, 3: 0, 2: 0, 1: 0 })
    expect(page.rating).toEqual({ average: 5, count: 10 })
    expect(page.distribution[0]).toEqual({ stars: 5, count: 10, percentage: 100 })
    expect(page.totalCount).toBe(1)
    expect(page.reviewCount).toBe(10)
  })
})
