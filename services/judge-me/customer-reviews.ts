import { PROFILE_QUERY, requestCustomerAccount, type CustomerAccountRequest } from '~~/services/shopify/customer-account'
import { mapJudgeMeCustomerReviewPage, type JudgeMeCustomerReviewPage } from '~~/services/adapters/customer-review.adapter'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import type { CustomerReviewPage, CustomerReviewRating } from '~~/types/customer-review'
import type { JudgeMeRuntimeConfig } from '~~/config/judge-me-runtime'

const API_URL = 'https://api.judge.me/api/v1/reviews'
export const CUSTOMER_REVIEWS_PER_PAGE = 20

export interface JudgeMeReviewFetchOptions {
  method: 'GET' | 'POST'
  headers: Record<string, string>
  body?: Record<string, unknown>
}
export interface JudgeMeReviewFetchResponse { status: number; body: unknown }
export type JudgeMeReviewFetcher = (url: string, options: JudgeMeReviewFetchOptions) => Promise<JudgeMeReviewFetchResponse>

export interface JudgeMeReviewCreateInput {
  productId: string
  email: string
  name: string
  rating: CustomerReviewRating
  title: string
  body: string
}

export class JudgeMeSubmissionUncertainError extends Error {
  readonly uncertain = true
  constructor() { super('Judge.me did not confirm whether the review was accepted.') }
}

async function defaultFetcher(url: string, options: JudgeMeReviewFetchOptions): Promise<JudgeMeReviewFetchResponse> {
  const response = await fetch(url, {
    method: options.method,
    headers: options.headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  const text = await response.text()
  let body: unknown
  try { body = text ? JSON.parse(text) : undefined } catch { body = text }
  return { status: response.status, body }
}

function validateConfig(config: JudgeMeRuntimeConfig) {
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(config.shopDomain) || !config.apiToken || config.apiToken.length > 4096) {
    throw new CustomerAuthError(503, 'Customer reviews are temporarily unavailable.')
  }
}

function externalProductId(value: string): number {
  const match = value.match(/^gid:\/\/shopify\/Product\/([1-9]\d{0,24})$/)
  if (!match) throw new CustomerAuthError(400, 'Invalid review product.')
  return Number(match[1])
}

export function createJudgeMeCustomerReviewClient(config: JudgeMeRuntimeConfig, fetcher: JudgeMeReviewFetcher = defaultFetcher) {
  validateConfig(config)
  const headers = { 'X-Api-Token': config.apiToken }
  return {
    async list(email: string, page: number): Promise<CustomerReviewPage> {
      const query = new URLSearchParams({ shop_domain: config.shopDomain, reviewer_email: email, page: String(page), per_page: String(CUSTOMER_REVIEWS_PER_PAGE) })
      let response: JudgeMeReviewFetchResponse
      try { response = await fetcher(`${API_URL}?${query}`, { method: 'GET', headers }) } catch { throw new CustomerAuthError(502, 'Your reviews are temporarily unavailable. Please retry.') }
      if (response.status !== 200 || !response.body || typeof response.body !== 'object' || !Array.isArray((response.body as JudgeMeCustomerReviewPage).reviews)) {
        throw new CustomerAuthError(502, 'Your reviews are temporarily unavailable. Please retry.')
      }
      const raw = response.body as JudgeMeCustomerReviewPage
      const wireReviews = raw.reviews as unknown[]
      const expectedEmail = email.trim().toLowerCase()
      const ownedReviews = wireReviews.filter(value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false
        const reviewer = (value as { reviewer?: unknown }).reviewer
        return !!reviewer && typeof reviewer === 'object' && !Array.isArray(reviewer)
          && typeof (reviewer as { email?: unknown }).email === 'string'
          && (reviewer as { email: string }).email.trim().toLowerCase() === expectedEmail
      })
      const result = mapJudgeMeCustomerReviewPage({ ...raw, reviews: ownedReviews }, page, CUSTOMER_REVIEWS_PER_PAGE)
      result.pageInfo.hasNextPage = wireReviews.length >= CUSTOMER_REVIEWS_PER_PAGE
      return result
    },
    async create(input: JudgeMeReviewCreateInput): Promise<{ outcome: 'accepted' }> {
      const body = {
        shop_domain: config.shopDomain,
        platform: 'shopify',
        id: externalProductId(input.productId),
        email: input.email,
        name: input.name,
        rating: input.rating,
        title: input.title,
        body: input.body,
      }
      let response: JudgeMeReviewFetchResponse
      try { response = await fetcher(API_URL, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body }) } catch { throw new JudgeMeSubmissionUncertainError() }
      if (response.status === 200) return { outcome: 'accepted' }
      if (response.status >= 400 && response.status < 500 && response.status !== 408) throw new CustomerAuthError(422, 'Judge.me could not accept this review. Check it and try again.')
      throw new JudgeMeSubmissionUncertainError()
    },
  }
}

interface ReviewIdentityCustomer {
  id?: string | null
  firstName?: string | null
  lastName?: string | null
  emailAddress?: { emailAddress?: string | null } | null
}

export async function readReviewCustomerIdentity(accessToken: string, customerId: string, request: CustomerAccountRequest = requestCustomerAccount) {
  const result = await request<{ customer: ReviewIdentityCustomer | null }>(accessToken, PROFILE_QUERY)
  const customer = result.customer
  const email = String(customer?.emailAddress?.emailAddress ?? '').trim()
  if (customer?.id !== customerId || !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new CustomerAuthError(502, 'Your account email is temporarily unavailable.')
  }
  const name = [customer.firstName, customer.lastName].map(value => String(value ?? '').trim()).filter(Boolean).join(' ').slice(0, 255)
  return { email, name: name || 'OZERO Customer' }
}
