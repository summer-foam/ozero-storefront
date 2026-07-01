import type { RawProductReviewsResponse, RawReviewResponse } from '~~/services/adapters/review.adapter'
import reviewFixture from '~~/services/mocks/product-reviews.fixture.json'

export interface GetProductReviewsParams {
  productId: string | number
  pageIndex: number
  pageSize: number
}

function shouldUseMock(): boolean {
  try {
    return !!useRuntimeConfig().public.useMock
  } catch {
    return true
  }
}

function emptyReviewsResponse(): RawProductReviewsResponse {
  return {
    avgRatings: '0',
    avgStarsNum: 0,
    fiveStars: 0,
    fiveStarsNum: 0,
    fourStars: 0,
    fourStarsNum: 0,
    threeStars: 0,
    threeStarsNum: 0,
    twoStars: 0,
    twoStarsNum: 0,
    oneStars: 0,
    oneStarsNum: 0,
    reviewCount: 0,
    reviewAnnexes: [],
    reviewResponses: [],
    pageCount: 0,
    totalCount: 0,
  }
}

function mockReviewsResponse(params: GetProductReviewsParams): RawProductReviewsResponse {
  const all = ((reviewFixture as Record<string, RawReviewResponse[]>)[String(params.productId)] ?? [])
  if (!all.length) return emptyReviewsResponse()

  const pageSize = Math.max(1, Number(params.pageSize || 10))
  const pageIndex = Math.max(0, Number(params.pageIndex || 0))
  const start = pageIndex * pageSize
  const page = all.slice(start, start + pageSize)
  const ratings = all.map(review => Number(review.ratings ?? 0)).filter(Number.isFinite)
  const average = ratings.length
    ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
    : 0
  const countForStars = (stars: number) => ratings.filter(rating => Math.round(rating) === stars).length
  const percentageForStars = (stars: number) => {
    if (!ratings.length) return 0
    return (countForStars(stars) / ratings.length) * 100
  }

  return {
    avgRatings: average.toFixed(1),
    avgStarsNum: Number(average.toFixed(1)),
    fiveStars: percentageForStars(5),
    fiveStarsNum: countForStars(5),
    fourStars: percentageForStars(4),
    fourStarsNum: countForStars(4),
    threeStars: percentageForStars(3),
    threeStarsNum: countForStars(3),
    twoStars: percentageForStars(2),
    twoStarsNum: countForStars(2),
    oneStars: percentageForStars(1),
    oneStarsNum: countForStars(1),
    reviewCount: all.length,
    reviewAnnexes: [],
    reviewResponses: page,
    pageCount: Math.ceil(all.length / pageSize),
    totalCount: all.length,
  }
}

export async function getProductReviews(params: GetProductReviewsParams): Promise<RawProductReviewsResponse> {
  if (shouldUseMock()) return mockReviewsResponse(params)

  return createApiClient()('/Review/GetProductReview', {
    method: 'POST',
    body: {
      productId: params.productId,
      page: {
        pageIndex: params.pageIndex,
        pageSize: params.pageSize,
      },
    },
  }) as unknown as Promise<RawProductReviewsResponse>
}
