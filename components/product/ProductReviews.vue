<template>
  <section id="product-reviews" class="container py-16" style="scroll-margin-top: 150px">
    <div class="border-t border-neutral-200 pt-10">
      <div class="space-y-10">
        <aside class="grid gap-8 lg:grid-cols-[18rem_1fr] lg:items-start lg:gap-12">
          <div>
          <p class="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">{{ $t('commerce.product.reviews') }}</p>
          <div v-if="rating" class="mt-3">
            <div class="flex items-end gap-3">
              <span class="text-5xl font-semibold leading-none tracking-tight tabular-nums">{{ rating.average.toFixed(1) }}</span>
              <span class="pb-1 text-sm text-neutral-500">/ 5</span>
            </div>
            <div class="mt-3 flex items-center gap-2">
              <span class="text-[23px] leading-none text-[#333]" aria-hidden="true">{{ starString(rating.average) }}</span>
              <span class="text-sm text-neutral-500">{{ $t('copy.basedOn_9ket0l') }} {{ totalLabel }}</span>
            </div>
          </div>
          <div v-else class="mt-3 text-sm text-neutral-500">{{ $t('copy.noRatingYet_1jilh25') }}</div>

          <dl v-if="normalizedDistribution.some(item => item.count > 0)" class="mt-6 space-y-2">
            <div v-for="item in normalizedDistribution" :key="item.stars" class="grid grid-cols-[2.5rem_1fr_2rem] items-center gap-2 text-xs">
              <dt class="text-neutral-500">{{ item.stars }} {{ $t('copy.star_1m1y9v5') }}</dt>
              <dd class="h-1.5 overflow-hidden rounded-full bg-neutral-100">
                <div class="h-full rounded-full bg-neutral-900" :style="{ width: `${item.percentage}%` }" />
              </dd>
              <dd class="text-right tabular-nums text-neutral-500">{{ item.count }}</dd>
            </div>
          </dl>
          </div>
          <div v-if="highlights?.fit" class="border border-neutral-200 p-5 lg:p-6">
            <div>
              <div class="flex justify-between text-xs text-neutral-500"><span>{{ $t('copy.howWasTheFit_8l2vy5') }}</span><span>{{ highlights.fit.sampleSize }} {{ $t('copy.reviewSignals_1xbqg3k') }}</span></div>
              <div class="mt-3 grid grid-cols-3 text-xs text-neutral-500"><span>{{ $t('copy.runsSmall_1qqtnco') }}</span><span class="text-center font-medium text-neutral-900">{{ highlights.fit.label }}</span><span class="text-right">{{ $t('copy.runsLarge_ko8rw0') }}</span></div>
            </div>
          </div>
        </aside>

        <div>
          <div v-if="loading && !reviews.length" class="space-y-4" aria-live="polite">
            <p class="text-sm font-medium text-neutral-700">{{ $t('copy.loadingReviews_10d5idi') }}</p>
            <div v-for="index in 3" :key="index" class="animate-pulse border-t border-neutral-200 pt-4">
              <div class="h-4 w-1/3 rounded bg-neutral-100" />
              <div class="mt-3 h-3 w-full rounded bg-neutral-100" />
              <div class="mt-2 h-3 w-2/3 rounded bg-neutral-100" />
            </div>
          </div>

          <div v-else-if="error && !reviews.length" class="border border-neutral-200 p-5">
            <div class="flex gap-3">
              <UIcon name="i-lucide-circle-alert" class="mt-0.5 size-5 shrink-0 text-neutral-700" />
              <div>
                <p class="text-sm font-semibold text-neutral-900">{{ $t('copy.reviewsCouldNotLoad_rcn82i') }}</p>
                <p class="mt-1 text-sm text-neutral-500">{{ error }}</p>
                <button
                  type="button"
                  data-test="review-retry"
                  class="mt-4 inline-flex h-10 items-center justify-center border border-neutral-900 px-4 text-xs font-semibold uppercase tracking-[0.12em] transition-colors hover:bg-neutral-900 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
                  @click="$emit('retry')"
                >
                  {{ $t('copy.retry_zkouah') }}
                </button>
                <button v-if="hasActiveQuery || query?.sort === 'highest' || query?.sort === 'lowest'" type="button" class="ml-4 mt-4 text-sm underline" @click="resetQuery">{{ $t('commerce.pdp.clearReviewFilters') }}</button>
              </div>
            </div>
          </div>

          <EmptyState
            v-else-if="!reviews.length && !hasActiveQuery"
            icon="i-lucide-message-square"
            :title="$t('copy.noReviewsYet_ou0cml')"
            description="Customer reviews will appear here after shoppers share feedback."
          />

          <template v-else>
            <div class="mt-8 flex flex-col gap-3 border-b border-t border-neutral-200 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p class="text-sm text-neutral-500">{{ $t('commerce.pdp.reviewResultsSummary', { visible: reviews.length, total: totalCount }) }}</p>
              <div class="flex items-center gap-3">
                <button type="button" data-test="review-mobile-filter-open" class="inline-flex h-11 items-center border border-neutral-900 px-4 text-xs uppercase tracking-[0.12em] sm:hidden" @click="openMobileFilters">{{ $t('commerce.pdp.reviewFilters') }}</button>
                <form data-test="review-search-form" class="hidden sm:flex" @submit.prevent="submitSearch">
                  <input id="review-search" v-model="searchDraft" data-test="review-search" type="search" :aria-label="$t('commerce.pdp.reviewSearch')" :placeholder="$t('commerce.pdp.reviewSearchPlaceholder')" class="h-11 w-48 border border-neutral-300 px-3 text-sm focus:border-neutral-900 focus:outline-none">
                </form>
                <div class="flex items-center gap-2 text-sm text-neutral-600">
                  <span>{{ $t('commerce.collection.filters') }}</span>
                  <USelect
                    id="review-star-filter"
                    :model-value="starFilter"
                    :items="starFilterItems"
                    value-key="value"
                    data-test="review-star-filter"
                    class="hidden w-40 sm:block"
                    :aria-label="$t('copy.filterReviews_1fahbt2')"
                    @update:model-value="updateStarFilter"
                  />
                </div>
                <div class="flex items-center gap-2 text-sm text-neutral-600">
                  <span>{{ $t('copy.sort_10q0c8h') }}</span>
                  <USelect
                    id="review-sort"
                    :model-value="sort"
                    :items="sortItems"
                    value-key="value"
                    data-test="review-sort"
                    class="w-44"
                    :aria-label="$t('copy.sortReviews_t0uvnc')"
                    @update:model-value="updateSort"
                  />
                </div>
              </div>
            </div>

            <EmptyState
              v-if="!reviews.length"
              icon="i-lucide-search-x"
              :title="$t('copy.noReviewsMatchTheseFilters_1net47e')"
              description="Try a different star rating or show all loaded reviews."
            />

            <div v-else class="divide-y divide-neutral-200">
              <article v-for="review in reviews" :key="review.id" class="py-8">
                <div class="flex flex-col gap-4 sm:flex-row sm:justify-between">
                  <div>
                    <p data-test="review-title" class="text-sm font-semibold text-neutral-900">{{ review.title || 'Customer review' }}</p>
                    <p class="mt-1 text-[23px] leading-none text-[#333]" :aria-label="$t('copy.reviewRating_1ji9m5m')">{{ starString(review.rating) }}</p>
                  </div>
                  <div class="text-sm text-neutral-500 sm:text-right">
                    <p class="font-medium text-neutral-900">{{ review.author }}</p>
                    <p v-if="review.verifiedBuyer" class="mt-1 inline-flex items-center gap-1">
                      <UIcon name="i-lucide-badge-check" class="size-4" />
                      <span>{{ $t('copy.verifiedBuyer_j4sucu') }}</span>
                    </p>
                    <p v-if="review.createdAt" class="mt-1">{{ formatDate(review.createdAt) }}</p>
                  </div>
                </div>
                <p class="mt-4 max-w-3xl text-sm leading-relaxed text-neutral-700">{{ review.body }}</p>
                <div v-if="review.media.length" class="mt-4 flex flex-wrap gap-3">
                  <div
                    v-for="media in review.media"
                    :key="media.url"
                    class="flex size-20 items-center justify-center overflow-hidden border border-neutral-200 bg-neutral-50"
                  >
                    <NuxtImg
                      v-if="media.type === 'image'"
                      :src="media.url"
                      :alt="`${review.title || 'Customer review'} media`"
                      class="size-full object-cover"
                      loading="lazy"
                    />
                    <UIcon v-else name="i-lucide-play" class="size-6 text-neutral-500" />
                  </div>
                </div>
                <p v-if="review.helpfulCount" class="mt-4 text-xs text-neutral-500">{{ review.helpfulCount }} {{ $t('copy.foundThisHelpful_1y022yb') }}</p>
              </article>
            </div>

            <div v-if="hasMore || loadingMore" class="mt-8 flex justify-center">
              <button
                type="button"
                data-test="review-load-more"
                class="inline-flex h-11 items-center justify-center border border-neutral-900 px-6 text-xs font-semibold uppercase tracking-[0.12em] transition-colors hover:bg-neutral-900 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:cursor-wait disabled:opacity-60"
                :disabled="loadingMore"
                @click="$emit('load-more')"
              >
                {{ loadingMore ? $t('commerce.pdp.reviewLoading') : $t('commerce.pdp.reviewLoadMore') }}
              </button>
            </div>
          </template>
        </div>
      </div>
    </div>
    <USlideover v-model:open="filterDrawerOpen" side="left" :title="$t('commerce.pdp.reviewFilters')" :ui="{ content: 'max-w-[22rem]' }">
      <template #body>
        <form data-test="review-mobile-filter-drawer" class="mt-2" @submit.prevent="applyMobileFilters">
          <span id="review-mobile-search-label" class="text-xs uppercase tracking-[0.12em]">{{ $t('commerce.pdp.reviewSearch') }}</span>
          <input id="review-mobile-search" v-model="mobileSearchDraft" type="search" aria-labelledby="review-mobile-search-label" :placeholder="$t('commerce.pdp.reviewSearchPlaceholder')" class="mt-2 h-11 w-full border border-neutral-300 px-3 text-sm">
          <span id="review-mobile-rating-label" class="mt-6 block text-xs uppercase tracking-[0.12em]">{{ $t('commerce.pdp.reviewRating') }}</span>
          <USelect :model-value="mobileStarDraft" :items="starFilterItems" value-key="value" aria-labelledby="review-mobile-rating-label" class="mt-2 w-full" @update:model-value="updateMobileStarDraft" />
          <button type="submit" class="mt-8 h-11 w-full bg-[#333] px-4 text-xs uppercase tracking-[0.12em] text-white">{{ $t('commerce.pdp.applyReviewFilters') }}</button>
        </form>
      </template>
    </USlideover>
  </section>
</template>

<script setup lang="ts">
import type { ProductRating } from '~~/types/product'
import type { ProductReview, ProductReviewDistribution, ProductReviewHighlights, ProductReviewQuery, ProductReviewSort } from '~~/types/review'

type StarFilter = 'all' | '1' | '2' | '3' | '4' | '5'
type ReviewSort = ProductReviewSort

const props = withDefaults(defineProps<{
  rating?: ProductRating
  distribution?: readonly ProductReviewDistribution[]
  reviews?: readonly ProductReview[]
  highlights?: ProductReviewHighlights
  totalCount?: number
  hasMore?: boolean
  loading?: boolean
  loadingMore?: boolean
  error?: string | null
  query?: ProductReviewQuery
}>(), {
  distribution: () => [],
  reviews: () => [],
  totalCount: 0,
  hasMore: false,
  loading: false,
  loadingMore: false,
  error: null,
  rating: undefined,
  highlights: undefined,
  query: undefined,
})
const { d, t } = useI18n()

const emit = defineEmits<{
  retry: []
  'load-more': []
  'query-change': [query: Partial<ProductReviewQuery>]
}>()

const starFilter = ref<StarFilter>('all')
const sort = ref<ReviewSort>('newest')
const searchDraft = ref('')
const filterDrawerOpen = ref(false)
const mobileSearchDraft = ref('')
const mobileStarDraft = ref<StarFilter>('all')

const starFilterItems = computed<{ label: string, value: StarFilter }[]>(() => [
  { label: t('commerce.pdp.reviewAllStars'), value: 'all' },
  ...([5, 4, 3, 2, 1] as const).map(stars => ({ label: t('commerce.pdp.reviewStars', { count: stars }), value: String(stars) as StarFilter })),
])

const sortItems = computed<{ label: string, value: ReviewSort }[]>(() => [
  { label: t('commerce.pdp.reviewSortNewest'), value: 'newest' },
  { label: t('commerce.pdp.reviewSortHighest'), value: 'highest' },
  { label: t('commerce.pdp.reviewSortLowest'), value: 'lowest' },
])

watch(() => props.query, (value) => {
  if (!value) return
  sort.value = value.sort
  starFilter.value = value.rating ? String(value.rating) as StarFilter : 'all'
  searchDraft.value = value.search ?? ''
}, { immediate: true, deep: true })

const normalizedDistribution = computed<ProductReviewDistribution[]>(() => {
  if (props.distribution.length) return [...props.distribution]
  return [5, 4, 3, 2, 1].map(stars => ({ stars: stars as 1 | 2 | 3 | 4 | 5, percentage: 0, count: 0 }))
})

const totalLabel = computed(() => {
  const total = props.rating?.count ?? props.totalCount ?? props.reviews.length
  return `${total} ${total === 1 ? 'review' : 'reviews'}`
})

const hasActiveQuery = computed(() => Boolean(props.query?.search || props.query?.rating))

function starString(value: number): string {
  const filled = Math.max(0, Math.min(5, Math.round(value)))
  return `${'★'.repeat(filled)}${'☆'.repeat(5 - filled)}`
}

function updateStarFilter(value: unknown) {
  starFilter.value = value as StarFilter
  emit('query-change', { rating: starFilter.value === 'all' ? undefined : Number(starFilter.value) as 1 | 2 | 3 | 4 | 5 })
}

function updateSort(value: unknown) {
  sort.value = value as ReviewSort
  emit('query-change', { sort: sort.value })
}

function submitSearch() {
  emit('query-change', {
    search: searchDraft.value.trim() || undefined,
    rating: starFilter.value === 'all' ? undefined : Number(starFilter.value) as 1 | 2 | 3 | 4 | 5,
    sort: sort.value,
  })
}

function resetQuery() {
  searchDraft.value = ''
  starFilter.value = 'all'
  sort.value = 'newest'
  emit('query-change', { search: undefined, rating: undefined, sort: 'newest' })
}

function openMobileFilters() {
  mobileSearchDraft.value = props.query?.search ?? searchDraft.value
  mobileStarDraft.value = props.query?.rating ? String(props.query.rating) as StarFilter : starFilter.value
  filterDrawerOpen.value = true
}

function updateMobileStarDraft(value: unknown) {
  mobileStarDraft.value = value as StarFilter
}

function applyMobileFilters() {
  emit('query-change', {
    search: mobileSearchDraft.value.trim() || undefined,
    rating: mobileStarDraft.value === 'all' ? undefined : Number(mobileStarDraft.value) as 1 | 2 | 3 | 4 | 5,
    sort: sort.value,
  })
  filterDrawerOpen.value = false
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return d(date, 'short')
}
</script>
