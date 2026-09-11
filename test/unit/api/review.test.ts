// @vitest-environment nuxt

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getProductReviews } from '../../../services/mock/review-api.mock'

describe('review api mock layer', () => {
  beforeEach(() => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock: true } }))
  })

  it('returns a paged mock review response for a known product', async () => {
    const response = await getProductReviews({ productId: 101, pageIndex: 0, pageSize: 2 })

    expect(response).toMatchObject({
      avgRatings: '4.8',
      avgStarsNum: 4.8,
      reviewCount: 5,
      pageCount: 3,
      totalCount: 5,
    })
    expect(response.reviewResponses).toHaveLength(2)
    expect(response.reviewResponses?.[0]?.productId).toBe(101)
  })

  it('returns an empty mock response for an unknown product', async () => {
    const response = await getProductReviews({ productId: 999, pageIndex: 0, pageSize: 2 })

    expect(response).toMatchObject({
      avgRatings: '0',
      avgStarsNum: 0,
      reviewCount: 0,
      pageCount: 0,
      totalCount: 0,
      reviewResponses: [],
      reviewAnnexes: [],
    })
  })
})
