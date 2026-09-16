import type { ProductRating } from '~~/types/product'

export type ProductReviewAttachmentType = 'image' | 'video' | 'file'

export interface ProductReviewAttachment {
  url: string
  type: ProductReviewAttachmentType
}

export interface ProductReview {
  id: string
  productId: string
  title: string
  body: string
  author: string
  country?: string
  verifiedBuyer: boolean
  rating: number
  helpfulCount: number
  media: readonly ProductReviewAttachment[]
  createdAt: string
}

export interface ProductReviewDistribution {
  stars: 1 | 2 | 3 | 4 | 5
  percentage: number
  count: number
}

export interface ProductFitSignal {
  label: 'Runs small' | 'True to size' | 'Runs large'
  value: number
  sampleSize: number
  smallCount: number
  trueCount: number
  largeCount: number
}

export interface ProductReviewHighlights {
  summary: string
  generatedFromReviews: boolean
  themes: string[]
  fit?: ProductFitSignal
}

export interface ProductReviewsPage {
  rating?: ProductRating
  distribution: ProductReviewDistribution[]
  reviews: ProductReview[]
  highlights: ProductReviewHighlights
  pageIndex: number
  pageSize: number
  pageCount: number
  totalCount: number
  reviewCount: number
  hasMore: boolean
}

export type ProductReviewSort = 'newest' | 'highest' | 'lowest'

export interface ProductReviewQuery {
  search?: string
  rating?: 1 | 2 | 3 | 4 | 5
  sort: ProductReviewSort
}
