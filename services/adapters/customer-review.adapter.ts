import sanitizeHtml from 'sanitize-html'
import type { CustomerReview, CustomerReviewPage, CustomerReviewRating, CustomerReviewStatus } from '~~/types/customer-review'

export interface JudgeMeCustomerReview {
  id?: unknown
  product_external_id?: unknown
  product_title?: unknown
  product_handle?: unknown
  title?: unknown
  body?: unknown
  rating?: unknown
  published?: unknown
  curated?: unknown
  hidden?: unknown
  created_at?: unknown
  reviewer?: unknown
}

export interface JudgeMeCustomerReviewPage {
  current_page?: unknown
  per_page?: unknown
  reviews?: unknown
}

function text(value: unknown, maximum: number): string {
  if (typeof value !== 'string') return ''
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })
    .replace(/&(amp|lt|gt|quot|#39);/g, entity => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[entity] || entity)
    .trim()
    .slice(0, maximum)
}

function status(value: JudgeMeCustomerReview): CustomerReviewStatus {
  const published = value.published === true || value.curated === 'ok'
  const unpublished = value.published === false || value.curated === 'spam' || value.hidden === true
  if (published === unpublished) return 'unknown'
  return published ? 'published' : 'unpublished'
}

function productId(value: unknown): string | null {
  const id = String(value ?? '').trim()
  return /^[1-9]\d{0,24}$/.test(id) ? `gid://shopify/Product/${id}` : null
}

function review(value: unknown): CustomerReview | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const raw = value as JudgeMeCustomerReview
  const id = String(raw.id ?? '').trim()
  const product = productId(raw.product_external_id)
  const rating = Number(raw.rating)
  if (!id || id.length > 128 || !product || !Number.isInteger(rating) || rating < 1 || rating > 5) return null
  const time = typeof raw.created_at === 'string' ? new Date(raw.created_at) : null
  return {
    id,
    productId: product,
    productTitle: text(raw.product_title, 500),
    productHandle: text(raw.product_handle, 255),
    rating: rating as CustomerReviewRating,
    title: text(raw.title, 500),
    body: text(raw.body, 20_000),
    createdAt: time && Number.isFinite(time.getTime()) ? time.toISOString() : '',
    status: status(raw),
  }
}

export function mapJudgeMeCustomerReviewPage(raw: JudgeMeCustomerReviewPage | null | undefined, page: number, perPage: number): CustomerReviewPage {
  const wireReviews = Array.isArray(raw?.reviews) ? raw.reviews : []
  return {
    reviews: wireReviews.map(review).filter((item): item is CustomerReview => item !== null),
    pageInfo: { page, perPage, hasNextPage: wireReviews.length >= perPage },
  }
}
