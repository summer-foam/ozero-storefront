import { getMemberReviews, getReviewOrders, getReviewEligibility, submitMemberReview } from '~~/services/api/customer-reviews'
import type { CustomerReviewEligibility, CustomerReviewSubmissionInput, CustomerReviewSubmissionResult } from '~~/types/customer-review'

export type ReviewDraft = Pick<CustomerReviewSubmissionInput, 'lineItemId' | 'rating' | 'title' | 'body'>

export function useMemberReviews() {
  const account = useCustomerAccount(async api => {
    const [reviews, orders] = await Promise.all([getMemberReviews(api), getReviewOrders(api)])
    return { reviews, orders }
  })
  const selectedOrderId = ref('')
  const eligibility = shallowRef<CustomerReviewEligibility | null>(null)
  const attempt = shallowRef<CustomerReviewSubmissionInput | null>(null)
  const outcome = ref<CustomerReviewSubmissionResult['outcome'] | ''>('')
  const eligibleOrders = computed(() => account.data.value?.orders.orders.filter(order => !order.cancelledAt && ['PAID', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus)) ?? [])

  function resetDraft() {
    selectedOrderId.value = ''; eligibility.value = null; attempt.value = null; outcome.value = ''
  }
  watch(() => account.session.value.sessionKey, resetDraft, { flush: 'sync' })
  async function selectOrder(orderId: string) {
    if (account.busy.value || attempt.value) return
    selectedOrderId.value = orderId; eligibility.value = null; outcome.value = ''
    if (!orderId) return
    const result = await account.submit(api => getReviewEligibility(api, orderId), false)
    if (result && selectedOrderId.value === orderId) eligibility.value = result
  }
  async function loadMoreReviews() {
    const data = account.data.value
    if (!data?.reviews.pageInfo.hasNextPage) return
    const result = await account.submit(api => getMemberReviews(api, data.reviews.pageInfo.page + 1), false)
    if (result && account.data.value === data) account.data.value = { ...data, reviews: { ...result, reviews: [...new Map([...data.reviews.reviews, ...result.reviews].map(review => [review.id, review])).values()] } }
  }
  async function loadMoreOrders() {
    const data = account.data.value
    if (!data?.orders.pageInfo.hasNextPage || !data.orders.pageInfo.endCursor) return
    const result = await account.submit(api => getReviewOrders(api, data.orders.pageInfo.endCursor!), false)
    if (result && account.data.value === data) account.data.value = { ...data, orders: { ...result, orders: [...new Map([...data.orders.orders, ...result.orders].map(order => [order.id, order])).values()] } }
  }
  async function sendAttempt() {
    const input = attempt.value
    if (!input || outcome.value || account.busy.value) return
    const result = await account.submit(async api => {
      try { return await submitMemberReview(api, input) }
      catch (error) {
        const status = (error as { status?: number; statusCode?: number }).status ?? (error as { statusCode?: number }).statusCode
        // Only definitive pre-submission rejections unlock the form. Lost responses reuse the exact attempt.
        if (status && [400, 401, 403, 404, 415, 422, 429, 503].includes(status) && attempt.value === input) attempt.value = null
        throw error
      }
    }, false)
    if (result && attempt.value === input) outcome.value = result.outcome
  }
  async function submitReview(draft: ReviewDraft) {
    if (account.busy.value || attempt.value || !eligibility.value?.products.some(product => product.lineItemId === draft.lineItemId)) return
    attempt.value = { ...draft, orderId: selectedOrderId.value, requestId: crypto.randomUUID() }
    await sendAttempt()
  }
  onMounted(() => { void account.load() })
  return reactive({ ...account, selectedOrderId, eligibility, eligibleOrders, attempt, outcome, selectOrder, loadMoreReviews, loadMoreOrders, submitReview, retrySubmission: sendAttempt, resetDraft })
}
