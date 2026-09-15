import { CustomerAuthError } from '../shopify/customer-auth'
import type { CustomerOrderLine } from '~~/types/customer-order'
import type { CustomerReviewEligibility, CustomerReviewSubmissionInput, CustomerReviewSubmissionResult } from '~~/types/customer-review'
import type { AccountReviewDependencies, AccountReviewService, AccountReviewSession, ReviewSubmissionRecord } from './contracts'

const ORDER_ID = /^gid:\/\/shopify\/Order\/[1-9]\d{0,24}$/
const LINE_ID = /^gid:\/\/shopify\/LineItem\/[1-9]\d{0,24}$/
const PRODUCT_ID = /^gid:\/\/shopify\/Product\/[1-9]\d{0,24}$/
const REQUEST_ID = /^[A-Za-z0-9_-]{16,128}$/

function field(body: Record<string, unknown>, key: 'title' | 'body', maximum: number, required: boolean): string {
  if (typeof body[key] !== 'string') throw new CustomerAuthError(400, `Invalid review ${key}.`)
  const value = body[key].trim()
  const length = [...value].length
  if (length > maximum || required && !length || [...value].some(character => {
    const code = character.charCodeAt(0)
    return code < 32 && character !== '\n' && character !== '\r' && character !== '\t' || code === 127
  })) throw new CustomerAuthError(400, `Invalid review ${key}.`)
  return value
}

export function parseCustomerReviewSubmission(value: unknown): CustomerReviewSubmissionInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new CustomerAuthError(400, 'Invalid review submission.')
  const body = value as Record<string, unknown>
  const keys = ['orderId', 'lineItemId', 'rating', 'title', 'body', 'requestId']
  if (Object.keys(body).length !== keys.length || Object.keys(body).some(key => !keys.includes(key))
    || typeof body.orderId !== 'string' || !ORDER_ID.test(body.orderId)
    || typeof body.lineItemId !== 'string' || !LINE_ID.test(body.lineItemId)
    || typeof body.requestId !== 'string' || !REQUEST_ID.test(body.requestId)
    || !Number.isInteger(body.rating) || Number(body.rating) < 1 || Number(body.rating) > 5) throw new CustomerAuthError(400, 'Invalid review submission.')
  return {
    orderId: body.orderId,
    lineItemId: body.lineItemId,
    requestId: body.requestId,
    rating: body.rating as CustomerReviewSubmissionInput['rating'],
    title: field(body, 'title', 120, false),
    body: field(body, 'body', 5000, true),
  }
}

function validateOrderId(value: unknown): string {
  if (typeof value !== 'string' || !ORDER_ID.test(value)) throw new CustomerAuthError(400, 'Invalid order.')
  return value
}

function product(line: CustomerOrderLine) {
  return line.productId && PRODUCT_ID.test(line.productId) ? {
    lineItemId: line.id,
    productId: line.productId,
    title: line.title,
    variantTitle: line.variantTitle,
    image: line.image,
  } : null
}

function assertEligibleOrder(order: { cancelledAt: string | null; paymentStatus: string }) {
  if (order.cancelledAt || !['PAID', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus)) {
    throw new CustomerAuthError(422, 'Reviews are available only for paid, non-cancelled purchases.')
  }
}

function existingResult(record: ReviewSubmissionRecord, input: CustomerReviewSubmissionInput, deps: AccountReviewDependencies): CustomerReviewSubmissionResult {
  if (record.requestDigest !== deps.store.digest(input.requestId)) throw new CustomerAuthError(422, 'A review was already submitted or is pending for this purchase.')
  if (record.payloadDigest !== deps.store.digest(JSON.stringify(input))) throw new CustomerAuthError(422, 'This request ID was already used for a different review.')
  return { requestId: input.requestId, outcome: record.status === 'accepted' ? 'accepted' : 'unknown' }
}

function submissionSlot(deps: AccountReviewDependencies, customerId: string, orderId: string, lineItemId: string) {
  return deps.store.digest(`${customerId}\0${orderId}\0${lineItemId}`)
}

export function createAccountReviewService(deps: AccountReviewDependencies): AccountReviewService {
  async function readEligible(session: AccountReviewSession, orderId: string) {
    const order = await deps.orders.read(session.accessToken, session.user.id, validateOrderId(orderId))
    assertEligibleOrder(order)
    return order
  }
  return {
    async list(session, page) {
      if (!Number.isInteger(page) || page < 1 || page > 100_000) throw new CustomerAuthError(400, 'Invalid reviews page.')
      const identity = await deps.identity(session.accessToken, session.user.id)
      return deps.judgeMe.list(identity.email, page)
    },
    async eligible(session, orderId): Promise<CustomerReviewEligibility> {
      const order = await readEligible(session, orderId)
      const candidates = order.lines.map(product).filter((item): item is NonNullable<typeof item> => item !== null)
      const records = await Promise.all(candidates.map(item => deps.store.read(submissionSlot(deps, session.user.id, order.id, item.lineItemId))))
      return { orderId: order.id, orderNumber: order.number, products: candidates.filter((_item, index) => records[index] === null) }
    },
    async submit(session, value) {
      const input = parseCustomerReviewSubmission(value)
      const order = await readEligible(session, input.orderId)
      const line = order.lines.find(item => item.id === input.lineItemId)
      const eligibleProduct = line && product(line)
      if (!eligibleProduct) throw new CustomerAuthError(422, 'This product is not eligible for a review from the selected order.')
      const slot = submissionSlot(deps, session.user.id, input.orderId, input.lineItemId)
      return deps.store.lock(slot, async () => {
        const current = await deps.store.read(slot)
        if (current) return existingResult(current, input, deps)
        const pending: ReviewSubmissionRecord = {
          requestDigest: deps.store.digest(input.requestId),
          payloadDigest: deps.store.digest(JSON.stringify(input)),
          status: 'pending',
          updatedAt: Date.now(),
        }
        if (!await deps.store.claim(slot, pending)) {
          const claimed = await deps.store.read(slot)
          if (!claimed) throw new CustomerAuthError(503, 'Review submission storage is temporarily unavailable.')
          return existingResult(claimed, input, deps)
        }
        try {
          const identity = await deps.identity(session.accessToken, session.user.id)
          await deps.judgeMe.create({ productId: eligibleProduct.productId, email: identity.email, name: identity.name, rating: input.rating, title: input.title, body: input.body })
          try { await deps.store.write(slot, { ...pending, status: 'accepted', updatedAt: Date.now() }) } catch { return { requestId: input.requestId, outcome: 'unknown' } }
          return { requestId: input.requestId, outcome: 'accepted' }
        } catch (error) {
          if (error instanceof CustomerAuthError) { await deps.store.remove(slot); throw error }
          try { await deps.store.write(slot, { ...pending, status: 'uncertain', updatedAt: Date.now() }) } catch { /* The atomic pending claim remains the no-resend guard. */ }
          return { requestId: input.requestId, outcome: 'unknown' }
        }
      })
    },
  }
}
