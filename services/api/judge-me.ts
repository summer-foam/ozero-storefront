import type { ProductReviewsPage } from '~~/types/review'

export interface GetJudgeMeProductReviewsParams {
  productId: string
  pageIndex: number
  pageSize: number
}

export function getJudgeMeProductReviews(params: GetJudgeMeProductReviewsParams): Promise<ProductReviewsPage> {
  return $fetch<ProductReviewsPage>('/api/judge-me/reviews', {
    method: 'GET',
    query: params,
  })
}
