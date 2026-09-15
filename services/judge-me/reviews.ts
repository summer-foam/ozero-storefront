import type { JudgeMeRatingCounts, JudgeMeReviewsResponse } from '~~/services/adapters/judge-me-review.adapter'

const API_BASE = 'https://api.judge.me/api/v1'

export interface JudgeMeProductReviewsRequest {
  shopDomain: string
  apiToken: string
  productId: string
  pageIndex: number
  pageSize: number
}

type JudgeMeFetcher = (url: string) => Promise<unknown>

interface JudgeMeProductLookupResponse {
  product?: { id?: string | number | null } | null
}

interface JudgeMeCountResponse {
  count?: string | number | null
}

function externalProductId(value: string): string {
  const matched = value.match(/(?:^|\/)Product\/(\d+)$/)
  return matched?.[1] ?? value.trim()
}

function url(path: string, params: Record<string, string | number | boolean>) {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))
  return `${API_BASE}${path}?${query.toString()}`
}

function count(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0
}

function emptyPage(pageSize: number): JudgeMeReviewsResponse {
  return { current_page: 1, per_page: pageSize, total: 0, reviews: [] }
}

export async function fetchJudgeMeProductReviews(
  request: JudgeMeProductReviewsRequest,
  fetcher: JudgeMeFetcher,
): Promise<{ page: JudgeMeReviewsResponse, counts: JudgeMeRatingCounts }> {
  // Judge.me authenticates these private endpoints with query parameters.
  // Keep the credential-bearing URLs on the server and out of error messages.
  const auth = { shop_domain: request.shopDomain, api_token: request.apiToken }
  const product = await fetcher(url('/products/-1', {
    ...auth,
    external_id: externalProductId(request.productId),
  })) as JudgeMeProductLookupResponse
  const productId = String(product.product?.id ?? '').trim()
  const emptyCounts: JudgeMeRatingCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  if (!productId) return { page: emptyPage(request.pageSize), counts: emptyCounts }

  const shared = { ...auth, product_id: productId, published: true }
  const [page, ...counts] = await Promise.all([
    fetcher(url('/reviews', {
      ...shared,
      page: Math.max(0, request.pageIndex) + 1,
      per_page: Math.max(1, request.pageSize),
    })) as Promise<JudgeMeReviewsResponse>,
    ...([5, 4, 3, 2, 1] as const).map(stars =>
      fetcher(url('/reviews/count', { ...shared, rating: stars })) as Promise<JudgeMeCountResponse>),
  ])

  return {
    page,
    counts: {
      5: count(counts[0]?.count),
      4: count(counts[1]?.count),
      3: count(counts[2]?.count),
      2: count(counts[3]?.count),
      1: count(counts[4]?.count),
    },
  }
}
