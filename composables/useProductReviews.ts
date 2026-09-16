import { computed, readonly, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { getProductReviews } from '~~/services/mock/review-api.mock'
import { getJudgeMeProductReviews } from '~~/services/api/judge-me'
import { buildProductReviewHighlights, mapProductReviewsPage } from '~~/services/adapters/review.adapter'
import type { ProductRating } from '~~/types/product'
import type { ProductReview, ProductReviewDistribution, ProductReviewQuery } from '~~/types/review'

export interface UseProductReviewsOptions {
  pageSize?: number
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Reviews could not load.'
}

function useMockApi(): boolean {
  return Boolean(useRuntimeConfig().public.useMock)
}

export function useProductReviews(
  productId: MaybeRefOrGetter<string | number | undefined>,
  options: UseProductReviewsOptions = {},
) {
  const pageSize = options.pageSize ?? 6
  const items = ref<ProductReview[]>([])
  const rating = ref<ProductRating | undefined>(undefined)
  const distribution = ref<ProductReviewDistribution[]>([])
  const pageIndex = ref(0)
  const pageCount = ref(0)
  const totalCount = ref(0)
  const reviewCount = ref(0)
  const pending = ref(false)
  const loadingMore = ref(false)
  const error = ref<string | null>(null)
  const query = ref<ProductReviewQuery>({ sort: 'newest' })
  let requestSequence = 0

  const highlights = computed(() =>
    buildProductReviewHighlights(items.value, rating.value, distribution.value)
  )

  const hasMore = computed(() => {
    if (pending.value || loadingMore.value) return false
    if (pageCount.value > 0) return pageIndex.value + 1 < pageCount.value
    return items.value.length < totalCount.value
  })

  function reset() {
    requestSequence++
    items.value = []
    rating.value = undefined
    distribution.value = []
    pageIndex.value = 0
    pageCount.value = 0
    totalCount.value = 0
    reviewCount.value = 0
    error.value = null
    pending.value = false
    loadingMore.value = false
  }

  async function loadPage(nextPageIndex: number, append: boolean) {
    const requestId = ++requestSequence
    const id = toValue(productId)
    if (id == null || id === '') {
      reset()
      return
    }

    error.value = null
    if (append) loadingMore.value = true
    else pending.value = true

    try {
      const page = useMockApi()
        ? mapProductReviewsPage(await getProductReviews({ productId: id, pageIndex: nextPageIndex, pageSize }), { pageIndex: nextPageIndex, pageSize })
        : await getJudgeMeProductReviews({ productId: String(id), pageIndex: nextPageIndex, pageSize, ...query.value })
      if (requestId !== requestSequence || String(toValue(productId) ?? '') !== String(id)) return
      items.value = append ? [...items.value, ...page.reviews] : page.reviews
      rating.value = page.rating
      distribution.value = page.distribution
      pageIndex.value = page.pageIndex
      pageCount.value = page.pageCount
      totalCount.value = page.totalCount
      reviewCount.value = page.reviewCount
    } catch (err) {
      if (requestId !== requestSequence) return
      error.value = errorMessage(err)
      if (!append) {
        items.value = []
        rating.value = undefined
        distribution.value = []
        pageCount.value = 0
        totalCount.value = 0
        reviewCount.value = 0
      }
    } finally {
      if (requestId === requestSequence) {
        pending.value = false
        loadingMore.value = false
      }
    }
  }

  async function retry() {
    await loadPage(0, false)
  }

  async function loadMore() {
    if (!hasMore.value) return
    await loadPage(pageIndex.value + 1, true)
  }

  async function setQuery(value: Partial<ProductReviewQuery>) {
    const next = { ...query.value, ...value }
    if (Object.prototype.hasOwnProperty.call(value, 'search')) next.search = value.search?.trim() || undefined
    query.value = next
    await loadPage(0, false)
  }

  watch(
    () => toValue(productId),
    () => {
      reset()
      void loadPage(0, false)
    },
    { immediate: true, flush: 'sync' },
  )

  return {
    items: readonly(items),
    rating: readonly(rating),
    distribution: readonly(distribution),
    highlights,
    pageIndex: readonly(pageIndex),
    pageCount: readonly(pageCount),
    totalCount: readonly(totalCount),
    reviewCount: readonly(reviewCount),
    pending: readonly(pending),
    loadingMore: readonly(loadingMore),
    error: readonly(error),
    query: readonly(query),
    hasMore,
    loadMore,
    retry,
    setQuery,
  }
}
