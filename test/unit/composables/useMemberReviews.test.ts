// @vitest-environment nuxt
import { defineComponent, nextTick } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMemberReviews } from '../../../composables/useMemberReviews'
import type { CustomerReviewSubmissionInput } from '../../../types/customer-review'

const mocks = vi.hoisted(() => ({ fetcher: vi.fn() }))
mockNuxtImport('useRequestFetch', () => () => mocks.fetcher)
const wrappers: Array<{ unmount: () => void }> = []
const session = { user: { id: 'gid://shopify/Customer/1', email: 'buyer@example.com' }, sessionKey: 'one' }
const orderId = 'gid://shopify/Order/1'
const emptyReviews = { reviews: [], pageInfo: { page: 1, perPage: 20, hasNextPage: false } }
let identity = session
beforeEach(() => {
  vi.resetAllMocks(); identity = session
  mocks.fetcher.mockImplementation(async (path: string) => {
    if (path.endsWith('/session')) return identity
    if (path.endsWith('/reviews/eligible')) return { orderId, orderNumber: '#1', products: [{ lineItemId: 'line-1', productId: 'gid://shopify/Product/1', title: 'Gloves', variantTitle: '', image: '' }] }
    if (path.endsWith('/reviews')) return emptyReviews
    if (path.endsWith('/orders')) return { orders: [], pageInfo: { hasNextPage: false, endCursor: null } }
  })
})
afterEach(() => wrappers.splice(0).forEach(wrapper => wrapper.unmount()))
const settle = async () => { await new Promise(resolve => setTimeout(resolve, 20)); await nextTick() }
async function setup() {
  let reviews!: ReturnType<typeof useMemberReviews>
  const wrapper = await mountSuspended(defineComponent({ setup() { reviews = useMemberReviews(); return () => null } }))
  wrappers.push(wrapper); await settle()
  return { reviews, wrapper }
}
describe('member review submission lifecycle', () => {
  it('retains request ID and payload across an ambiguous transport retry', async () => {
    const { reviews } = await setup()
    await reviews.selectOrder(orderId)
    const original = mocks.fetcher.getMockImplementation()!
    const posts: CustomerReviewSubmissionInput[] = []
    mocks.fetcher.mockImplementation(async (path, options) => {
      if (options?.method === 'POST') {
        posts.push(JSON.parse(options.body))
        if (posts.length === 1) throw new Error('Connection lost')
        return { requestId: posts[0].requestId, outcome: 'unknown' }
      }
      return original(path, options)
    })
    await reviews.submitReview({ lineItemId: 'line-1', rating: 5, title: '', body: 'Warm gloves.' })
    expect(reviews.attempt).not.toBeNull()
    await reviews.retrySubmission()
    expect(posts).toHaveLength(2)
    expect(posts[1]).toEqual(posts[0])
    expect(reviews.outcome).toBe('unknown')
    await reviews.retrySubmission()
    expect(posts).toHaveLength(2)
  })
  it('clears purchased product selection and draft attempt when the account changes', async () => {
    const { reviews } = await setup()
    await reviews.selectOrder(orderId)
    expect(reviews.eligibility?.products).toHaveLength(1)
    identity = { ...session, sessionKey: 'two', user: { ...session.user, id: 'gid://shopify/Customer/2' } }
    await reviews.load(); await nextTick()
    expect(reviews.selectedOrderId).toBe('')
    expect(reviews.eligibility).toBeNull()
    expect(reviews.attempt).toBeNull()
  })
  it('unlocks the selection after a definitive duplicate rejection instead of trapping the form', async () => {
    const { reviews } = await setup()
    await reviews.selectOrder(orderId)
    const original = mocks.fetcher.getMockImplementation()!
    mocks.fetcher.mockImplementation(async (path, options) => {
      if (options?.method === 'POST') throw { statusCode: 422, data: { statusMessage: 'Already reviewed.' } }
      return original(path, options)
    })
    await reviews.submitReview({ lineItemId: 'line-1', rating: 5, title: '', body: 'Warm gloves.' })
    expect(reviews.attempt).toBeNull()
    expect(reviews.error).toBe('Already reviewed.')
    expect(reviews.data).not.toBeNull()
    await reviews.selectOrder('')
    expect(reviews.selectedOrderId).toBe('')
  })
})
