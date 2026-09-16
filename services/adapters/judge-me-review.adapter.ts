import type { ProductRating } from '~~/types/product'
import type { ProductReview, ProductReviewDistribution, ProductReviewsPage } from '~~/types/review'

export interface JudgeMeReview {
  id?: string | number | null
  product_external_id?: string | number | null
  title?: string | null
  body?: string | null
  rating?: string | number | null
  verified?: string | null
  created_at?: string | null
  reviewer?: { name?: string | null } | null
  pictures?: Array<{
    hidden?: boolean | null
    urls?: { compact?: string | null, original?: string | null } | null
  }> | null
}

export interface JudgeMeReviewsResponse {
  current_page?: number | null
  per_page?: number | null
  total?: number | null
  reviews?: JudgeMeReview[] | null
}

export type JudgeMeRatingCounts = Record<1 | 2 | 3 | 4 | 5, number>

function number(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function text(value: unknown): string {
  return String(value ?? '').replace(/<[^>]*>/g, '').trim()
}

function distribution(counts: JudgeMeRatingCounts, total: number): ProductReviewDistribution[] {
  return ([5, 4, 3, 2, 1] as const).map(stars => ({
    stars,
    count: Math.max(0, number(counts[stars])),
    percentage: total > 0 ? Math.round((Math.max(0, number(counts[stars])) / total) * 10000) / 100 : 0,
  }))
}

function rating(counts: JudgeMeRatingCounts, total: number): ProductRating | undefined {
  if (total <= 0) return undefined
  const average = ([1, 2, 3, 4, 5] as const)
    .reduce((sum, stars) => sum + stars * Math.max(0, number(counts[stars])), 0) / total
  return { average: Math.round(average * 10) / 10, count: total }
}

function review(value: JudgeMeReview): ProductReview {
  const media = (value.pictures ?? [])
    .filter(picture => !picture.hidden)
    .map(picture => String(picture.urls?.compact ?? picture.urls?.original ?? '').trim())
    .filter(Boolean)
    .map(url => ({ url, type: 'image' as const }))

  return {
    id: String(value.id ?? ''),
    productId: String(value.product_external_id ?? ''),
    title: text(value.title),
    body: text(value.body),
    author: text(value.reviewer?.name) || 'Anonymous',
    verifiedBuyer: value.verified === 'buyer',
    rating: Math.min(5, Math.max(1, number(value.rating))),
    helpfulCount: 0,
    media,
    createdAt: String(value.created_at ?? ''),
  }
}

export function mapJudgeMeReviewsPage(
  raw: JudgeMeReviewsResponse | null | undefined,
  counts: JudgeMeRatingCounts,
): ProductReviewsPage {
  const total = Math.max(0, number(raw?.total))
  const globalTotal = ([5, 4, 3, 2, 1] as const).reduce((sum, stars) => sum + Math.max(0, number(counts[stars])), 0)
  const pageSize = Math.max(0, number(raw?.per_page))
  const currentPage = Math.max(1, number(raw?.current_page) || 1)
  const pageIndex = currentPage - 1
  const pageCount = pageSize > 0 ? Math.ceil(total / pageSize) : 0
  const reviewDistribution = distribution(counts, globalTotal)

  return {
    rating: rating(counts, globalTotal),
    distribution: reviewDistribution,
    reviews: (raw?.reviews ?? []).map(review),
    highlights: { summary: '', generatedFromReviews: false, themes: [] },
    pageIndex,
    pageSize,
    pageCount,
    totalCount: total,
    reviewCount: globalTotal,
    hasMore: pageIndex + 1 < pageCount,
  }
}
