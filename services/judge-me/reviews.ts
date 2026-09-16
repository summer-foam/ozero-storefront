import type { JudgeMeRatingCounts, JudgeMeReviewsResponse } from '~~/services/adapters/judge-me-review.adapter'
import type { ProductReviewSort } from '~~/types/review'

const API_BASE = 'https://api.judge.me/api/v1'
const COMPLETE_QUERY_LIMIT = 1000
const UPSTREAM_PAGE_SIZE = 100

export interface JudgeMeProductReviewsRequest {
  shopDomain: string
  apiToken: string
  productId: string
  pageIndex: number
  pageSize: number
  search?: string
  rating?: 1 | 2 | 3 | 4 | 5
  sort?: ProductReviewSort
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
  const completeQuery = Boolean(request.search) || request.rating !== undefined || (request.sort !== undefined && request.sort !== 'newest')
  const upstreamPageSize = completeQuery ? UPSTREAM_PAGE_SIZE : Math.max(1, request.pageSize)
  const [page, ...counts] = await Promise.all([
    fetcher(url('/reviews', {
      ...shared,
      page: completeQuery ? 1 : Math.max(0, request.pageIndex) + 1,
      per_page: upstreamPageSize,
    })) as Promise<JudgeMeReviewsResponse>,
    ...([5, 4, 3, 2, 1] as const).map(stars =>
      fetcher(url('/reviews/count', { ...shared, rating: stars })) as Promise<JudgeMeCountResponse>),
  ])

  let resultPage = page
  if (completeQuery) {
    const countTotal = counts.reduce((sum, value) => sum + count(value?.count), 0)
    const reportedTotal = count(page.total)
    const total = reportedTotal || countTotal
    if (total > COMPLETE_QUERY_LIMIT) {
      throw new Error(`Judge.me complete review query limit exceeded (${COMPLETE_QUERY_LIMIT})`)
    }
    const allReviews = [...(page.reviews ?? [])]
    const pageCount = Math.ceil(total / UPSTREAM_PAGE_SIZE)
    if (pageCount > 1) {
      const remaining = await Promise.all(Array.from({ length: pageCount - 1 }, (_, index) =>
        fetcher(url('/reviews', { ...shared, page: index + 2, per_page: UPSTREAM_PAGE_SIZE })) as Promise<JudgeMeReviewsResponse>))
      for (const next of remaining) allReviews.push(...(next.reviews ?? []))
    }
    const identified = allReviews.map(review => String(review.id ?? '').trim()).filter(Boolean)
    if (allReviews.length !== total || (identified.length === allReviews.length && new Set(identified).size !== total)) {
      throw new Error('Judge.me returned an incomplete complete-review query')
    }

    const search = request.search?.trim().toLocaleLowerCase() ?? ''
    const filtered = allReviews.filter((review) => {
      if (request.rating !== undefined && Number(review.rating) !== request.rating) return false
      if (!search) return true
      return [review.title, review.body, review.reviewer?.name]
        .some(value => String(value ?? '').toLocaleLowerCase().includes(search))
    })
    filtered.sort((left, right) => {
      if (request.sort === 'highest') return Number(right.rating) - Number(left.rating)
      if (request.sort === 'lowest') return Number(left.rating) - Number(right.rating)
      return Date.parse(String(right.created_at ?? '')) - Date.parse(String(left.created_at ?? ''))
    })
    const pageSize = Math.max(1, request.pageSize)
    const pageIndex = Math.max(0, request.pageIndex)
    resultPage = {
      current_page: pageIndex + 1,
      per_page: pageSize,
      total: filtered.length,
      reviews: filtered.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
    }
  }

  return {
    page: resultPage,
    counts: {
      5: count(counts[0]?.count),
      4: count(counts[1]?.count),
      3: count(counts[2]?.count),
      2: count(counts[3]?.count),
      1: count(counts[4]?.count),
    },
  }
}
