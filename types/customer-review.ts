export type CustomerReviewRating = 1 | 2 | 3 | 4 | 5
export type CustomerReviewStatus = 'published' | 'unpublished' | 'unknown'

export interface CustomerReview {
  id: string
  productId: string
  productTitle: string
  productHandle: string
  rating: CustomerReviewRating
  title: string
  body: string
  createdAt: string
  status: CustomerReviewStatus
}

export interface CustomerReviewPage {
  reviews: CustomerReview[]
  pageInfo: { page: number; perPage: number; hasNextPage: boolean }
}

export interface CustomerReviewEligibleProduct {
  lineItemId: string
  productId: string
  title: string
  variantTitle: string
  image: string
}

export interface CustomerReviewEligibility {
  orderId: string
  orderNumber: string
  products: CustomerReviewEligibleProduct[]
}

export interface CustomerReviewSubmissionInput {
  orderId: string
  lineItemId: string
  rating: CustomerReviewRating
  title: string
  body: string
  requestId: string
}

export interface CustomerReviewSubmissionResult {
  requestId: string
  outcome: 'accepted' | 'unknown'
}
