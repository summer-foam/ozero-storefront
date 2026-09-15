import type { CustomerAccountApi } from './customer-account'
import type { CustomerOrderPage } from '~~/types/customer-order'
import type { CustomerReviewEligibility, CustomerReviewPage, CustomerReviewSubmissionInput, CustomerReviewSubmissionResult } from '~~/types/customer-review'

export const getMemberReviews = (api: CustomerAccountApi, page = 1) => api.request<CustomerReviewPage>('/reviews', { query: { page } })
export const getReviewOrders = (api: CustomerAccountApi, after?: string) => api.request<CustomerOrderPage>('/orders', { query: { after } })
export const getReviewEligibility = (api: CustomerAccountApi, orderId: string) => api.request<CustomerReviewEligibility>('/reviews/eligible', { query: { orderId } })
export const submitMemberReview = (api: CustomerAccountApi, body: CustomerReviewSubmissionInput) => api.request<CustomerReviewSubmissionResult>('/reviews', { method: 'POST', body })
