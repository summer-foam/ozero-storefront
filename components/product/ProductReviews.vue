<template>
  <section class="container py-16">
    <div class="border-t border-neutral-200 pt-10">
      <div class="flex flex-col gap-8 lg:grid lg:grid-cols-[18rem_1fr] lg:gap-12">
        <aside>
          <p class="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">{{ $t('commerce.product.reviews') }}</p>
          <div v-if="rating" class="mt-3">
            <div class="flex items-end gap-3">
              <span class="text-5xl font-semibold leading-none tracking-tight tabular-nums">{{ rating.average.toFixed(1) }}</span>
              <span class="pb-1 text-sm text-neutral-500">/ 5</span>
            </div>
            <div class="mt-3 flex items-center gap-2">
              <span class="text-[23px] leading-none text-[#FFA300]" aria-hidden="true">{{ starString(rating.average) }}</span>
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
              </div>
            </div>
          </div>

          <EmptyState
            v-else-if="!reviews.length"
            icon="i-lucide-message-square"
            :title="$t('copy.noReviewsYet_ou0cml')"
            description="Customer reviews will appear here after shoppers share feedback."
          />

          <template v-else>
            <div class="border border-neutral-200 p-5">
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 class="text-xl font-bold tracking-tight">{{ $t('copy.reviewHighlights_18xy272') }}</h2>
                  <p v-if="highlights?.generatedFromReviews" class="mt-1 text-xs uppercase tracking-[0.12em] text-neutral-500">
                    {{ $t('copy.generatedFromCustomerReviews_ikz08j') }}
                  </p>
                </div>
                <div v-if="highlights?.themes.length" class="flex flex-wrap gap-2">
                  <span
                    v-for="theme in highlights.themes"
                    :key="theme"
                    class="rounded-sm border border-neutral-200 px-2 py-1 text-xs font-medium text-neutral-600"
                  >
                    {{ theme }}
                  </span>
                </div>
              </div>

              <p class="mt-4 max-w-3xl text-sm leading-relaxed text-neutral-700">{{ highlights?.summary }}</p>

              <div v-if="highlights?.fit" class="mt-6 border-t border-neutral-200 pt-5">
                <div class="flex items-center justify-between gap-3">
                  <p class="text-sm font-semibold text-neutral-900">{{ $t('copy.howWasTheFit_8l2vy5') }}</p>
                  <p class="text-xs text-neutral-500">{{ highlights.fit.sampleSize }} {{ $t('copy.reviewSignals_1xbqg3k') }}</p>
                </div>
                <div class="relative mt-4 h-1.5 rounded-full bg-neutral-200">
                  <div
                    class="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-900"
                    :style="{ left: `${fitPosition}%` }"
                  />
                </div>
                <div class="mt-2 grid grid-cols-3 text-xs text-neutral-500">
                  <span>{{ $t('copy.runsSmall_1qqtnco') }}</span>
                  <span class="text-center font-medium text-neutral-900">{{ highlights.fit.label }}</span>
                  <span class="text-right">{{ $t('copy.runsLarge_ko8rw0') }}</span>
                </div>
              </div>
            </div>

            <div class="mt-8 flex flex-col gap-3 border-b border-t border-neutral-200 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p class="text-sm text-neutral-500">{{ $t('commerce.collection.showing') }} {{ filteredReviews.length }} {{ $t('commerce.collection.of') }} {{ reviews.length }} {{ $t('copy.loadedReviews_1iqwrgl') }}</p>
              <div class="flex flex-col gap-3 sm:flex-row">
                <div class="flex items-center gap-2 text-sm text-neutral-600">
                  <span>{{ $t('commerce.collection.filters') }}</span>
                  <USelect
                    id="review-star-filter"
                    :model-value="starFilter"
                    :items="starFilterItems"
                    value-key="value"
                    data-test="review-star-filter"
                    class="w-40"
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
              v-if="!filteredReviews.length"
              icon="i-lucide-search-x"
              :title="$t('copy.noReviewsMatchTheseFilters_1net47e')"
              description="Try a different star rating or show all loaded reviews."
            />

            <div v-else class="divide-y divide-neutral-200">
              <article v-for="review in filteredReviews" :key="review.id" class="py-6">
                <div class="flex flex-col gap-4 sm:flex-row sm:justify-between">
                  <div>
                    <p data-test="review-title" class="text-sm font-semibold text-neutral-900">{{ review.title || 'Customer review' }}</p>
                    <p class="mt-1 text-[23px] leading-none text-[#FFA300]" :aria-label="$t('copy.reviewRating_1ji9m5m')">{{ starString(review.rating) }}</p>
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
                {{ loadingMore ? 'Loading reviews' : 'Load more' }}
              </button>
            </div>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductRating } from '~~/types/product'
import type { ProductReview, ProductReviewDistribution, ProductReviewHighlights } from '~~/types/review'

type StarFilter = 'all' | '1' | '2' | '3' | '4' | '5'
type ReviewSort = 'newest' | 'highest' | 'lowest' | 'helpful'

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
}>(), {
  distribution: () => [],
  reviews: () => [],
  totalCount: 0,
  hasMore: false,
  loading: false,
  loadingMore: false,
  error: null,
})
const { d } = useI18n()

defineEmits<{
  retry: []
  'load-more': []
}>()

const starFilter = ref<StarFilter>('all')
const sort = ref<ReviewSort>('newest')

const starFilterItems: { label: string, value: StarFilter }[] = [
  { label: 'All stars', value: 'all' },
  { label: '5 stars', value: '5' },
  { label: '4 stars', value: '4' },
  { label: '3 stars', value: '3' },
  { label: '2 stars', value: '2' },
  { label: '1 star', value: '1' },
]

const sortItems: { label: string, value: ReviewSort }[] = [
  { label: 'Newest', value: 'newest' },
  { label: 'Highest rated', value: 'highest' },
  { label: 'Lowest rated', value: 'lowest' },
  { label: 'Most helpful', value: 'helpful' },
]

const normalizedDistribution = computed<ProductReviewDistribution[]>(() => {
  if (props.distribution.length) return [...props.distribution]
  return [5, 4, 3, 2, 1].map(stars => ({ stars: stars as 1 | 2 | 3 | 4 | 5, percentage: 0, count: 0 }))
})

const totalLabel = computed(() => {
  const total = props.totalCount || props.rating?.count || props.reviews.length
  return `${total} ${total === 1 ? 'review' : 'reviews'}`
})

const fitPosition = computed(() => {
  const value = props.highlights?.fit?.value ?? 3
  return Math.min(100, Math.max(0, ((value - 1) / 4) * 100))
})

const filteredReviews = computed(() => {
  const filtered = props.reviews.filter((review) => {
    if (starFilter.value === 'all') return true
    return review.rating === Number(starFilter.value)
  })

  return [...filtered].sort((a, b) => {
    if (sort.value === 'highest') return b.rating - a.rating
    if (sort.value === 'lowest') return a.rating - b.rating
    if (sort.value === 'helpful') return b.helpfulCount - a.helpfulCount
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })
})

function starString(value: number): string {
  const filled = Math.max(0, Math.min(5, Math.round(value)))
  return `${'★'.repeat(filled)}${'☆'.repeat(5 - filled)}`
}

function updateStarFilter(value: unknown) {
  starFilter.value = value as StarFilter
}

function updateSort(value: unknown) {
  sort.value = value as ReviewSort
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return d(date, 'short')
}
</script>
