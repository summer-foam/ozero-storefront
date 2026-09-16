import { createError, defineEventHandler, getQuery, setResponseHeader } from 'h3'
import { readJudgeMeRuntimeConfig } from '~~/config/judge-me-runtime'
import { mapJudgeMeReviewsPage } from '~~/services/adapters/judge-me-review.adapter'
import { fetchJudgeMeProductReviews } from '~~/services/judge-me/reviews'
import type { ProductReviewSort } from '~~/types/review'

function positiveInteger(value: unknown, fallback: number, maximum: number): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(maximum, Math.max(1, Math.trunc(parsed)))
}

function nonNegativeInteger(value: unknown, fallback: number, maximum: number): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(maximum, Math.max(0, Math.trunc(parsed)))
}

class JudgeMeAuthenticationError extends Error {}

async function requestJudgeMe(url: string): Promise<unknown> {
  const response = await globalThis.fetch(url)
  if (response.status === 401 || response.status === 403) throw new JudgeMeAuthenticationError()
  if (!response.ok) throw new Error(`Judge.me returned HTTP ${response.status}`)
  return response.json()
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const productId = String(query.productId ?? '').trim()
  if (!productId) throw createError({ statusCode: 400, statusMessage: 'A Shopify product ID is required' })

  const config = readJudgeMeRuntimeConfig(process.env)
  if (!config.shopDomain || !config.apiToken) {
    throw createError({ statusCode: 503, statusMessage: 'Judge.me reviews are not configured' })
  }

  try {
    const pageSize = positiveInteger(query.pageSize, 6, 100)
    const pageIndex = nonNegativeInteger(query.pageIndex, 0, 10000)
    const search = String(query.search ?? '').trim().slice(0, 200)
    const parsedRating = Number(query.rating)
    const rating = Number.isInteger(parsedRating) && parsedRating >= 1 && parsedRating <= 5
      ? parsedRating as 1 | 2 | 3 | 4 | 5
      : undefined
    const sort: ProductReviewSort = ['highest', 'lowest'].includes(String(query.sort))
      ? String(query.sort) as ProductReviewSort
      : 'newest'
    const result = await fetchJudgeMeProductReviews({
      ...config,
      productId,
      pageIndex,
      pageSize,
      search: search || undefined,
      rating,
      sort,
    }, requestJudgeMe)

    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return mapJudgeMeReviewsPage(result.page, result.counts)
  } catch (error) {
    if (error instanceof JudgeMeAuthenticationError) {
      throw createError({ statusCode: 503, statusMessage: 'Judge.me reviews are not configured correctly' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Judge.me reviews are temporarily unavailable' })
  }
})
