import { describe, expect, it } from 'vitest'
import {
  buildProductReviewHighlights,
  mapProductReviewsPage,
} from '../../../services/adapters/review.adapter'

describe('mapProductReviewsPage', () => {
  it('maps product review response fields into the stable review page shape', () => {
    const page = mapProductReviewsPage({
      avgRatings: '4.6',
      avgStarsNum: 4.6,
      fiveStars: 72.72,
      fiveStarsNum: 8,
      fourStars: 18.18,
      fourStarsNum: 2,
      threeStars: 9.1,
      threeStarsNum: 1,
      twoStars: 0,
      twoStarsNum: 0,
      oneStars: 0,
      oneStarsNum: 0,
      reviewCount: 11,
      pageCount: 3,
      totalCount: 11,
      reviewResponses: [
        {
          id: 91,
          productId: 101,
          title: 'Great winter glove',
          details: 'The fit is perfect and the touchscreen fingertips work well.',
          contactName: 'Maya L.',
          country: 'US',
          isBuy: true,
          ratings: 5,
          praise: 7,
          fileUrl: 'https://cdn.example.com/review-91.jpg',
          fileUrls: [{ productReviewId: 91, fileUrl: 'https://cdn.example.com/review-91-video.mp4', fileType: 'video' }],
          createDate: '2026-01-12T10:20:00Z',
        },
      ],
    }, { pageIndex: 0, pageSize: 5 })

    expect(page.rating).toEqual({ average: 4.6, count: 11 })
    expect(page.distribution).toEqual([
      { stars: 5, percentage: 72.72, count: 8 },
      { stars: 4, percentage: 18.18, count: 2 },
      { stars: 3, percentage: 9.1, count: 1 },
      { stars: 2, percentage: 0, count: 0 },
      { stars: 1, percentage: 0, count: 0 },
    ])
    expect(page.reviews[0]).toMatchObject({
      id: '91',
      productId: '101',
      title: 'Great winter glove',
      body: 'The fit is perfect and the touchscreen fingertips work well.',
      author: 'Maya L.',
      country: 'US',
      verifiedBuyer: true,
      rating: 5,
      helpfulCount: 7,
      createdAt: '2026-01-12T10:20:00Z',
    })
    expect(page.reviews[0]?.media).toEqual([
      { url: 'https://cdn.example.com/review-91.jpg', type: 'image' },
      { url: 'https://cdn.example.com/review-91-video.mp4', type: 'video' },
    ])
    expect(page.pageIndex).toBe(0)
    expect(page.pageSize).toBe(5)
    expect(page.hasMore).toBe(true)
  })

  it('falls back to reviewAnnexes when reviewResponses is empty', () => {
    const page = mapProductReviewsPage({
      reviewCount: 1,
      reviewResponses: [],
      reviewAnnexes: [{ id: 1, productId: 101, details: 'Warm and comfortable.', ratings: 4 }],
    })

    expect(page.reviews).toHaveLength(1)
    expect(page.reviews[0]?.body).toBe('Warm and comfortable.')
  })

  it('returns safe empty values for missing input', () => {
    expect(mapProductReviewsPage(undefined)).toMatchObject({
      rating: undefined,
      distribution: [
        { stars: 5, percentage: 0, count: 0 },
        { stars: 4, percentage: 0, count: 0 },
        { stars: 3, percentage: 0, count: 0 },
        { stars: 2, percentage: 0, count: 0 },
        { stars: 1, percentage: 0, count: 0 },
      ],
      reviews: [],
      pageIndex: 0,
      pageSize: 0,
      pageCount: 0,
      totalCount: 0,
      hasMore: false,
    })
  })
})

describe('buildProductReviewHighlights', () => {
  it('builds a deterministic review summary from observed themes only', () => {
    const highlights = buildProductReviewHighlights([
      {
        id: '1',
        productId: '101',
        title: 'Daily commute',
        body: 'Very comfortable for winter commuting. The touchscreen fingertips work well.',
        author: 'Maya',
        verifiedBuyer: true,
        rating: 5,
        helpfulCount: 2,
        media: [],
        createdAt: '2026-01-01T00:00:00Z',
      },
      {
        id: '2',
        productId: '101',
        title: 'Good fit',
        body: 'The fit is perfect and the grip feels secure on cold rides.',
        author: 'Ren',
        verifiedBuyer: false,
        rating: 4,
        helpfulCount: 4,
        media: [],
        createdAt: '2026-01-02T00:00:00Z',
      },
    ], { average: 4.5, count: 2 })

    expect(highlights.generatedFromReviews).toBe(true)
    expect(highlights.themes).toEqual(['comfort', 'touchscreen use', 'grip'])
    expect(highlights.summary).toContain('comfort, touchscreen use, and grip')
    expect(highlights.summary).not.toContain('water resistance')
  })

  it('shows a fit signal only after at least two review text signals', () => {
    const oneSignal = buildProductReviewHighlights([
      {
        id: '1',
        productId: '101',
        title: 'Fit',
        body: 'The fit is perfect.',
        author: 'Maya',
        verifiedBuyer: true,
        rating: 5,
        helpfulCount: 0,
        media: [],
        createdAt: '2026-01-01T00:00:00Z',
      },
    ])
    expect(oneSignal.fit).toBeUndefined()

    const twoSignals = buildProductReviewHighlights([
      {
        id: '1',
        productId: '101',
        title: 'Fit',
        body: 'The fit is perfect.',
        author: 'Maya',
        verifiedBuyer: true,
        rating: 5,
        helpfulCount: 0,
        media: [],
        createdAt: '2026-01-01T00:00:00Z',
      },
      {
        id: '2',
        productId: '101',
        title: 'Sizing',
        body: 'They fit true to size.',
        author: 'Ren',
        verifiedBuyer: true,
        rating: 5,
        helpfulCount: 0,
        media: [],
        createdAt: '2026-01-02T00:00:00Z',
      },
    ])

    expect(twoSignals.fit).toMatchObject({
      label: 'True to size',
      sampleSize: 2,
    })
  })
})
