<template>
  <section
    v-if="shouldRender"
    :class="compact ? 'py-5' : 'mt-12'"
    :aria-label="$t('copy.searchDiscovery_ja65lf')"
  >
    <div
      v-if="error"
      class="flex items-center gap-2 text-sm text-neutral-600"
      role="alert"
    >
      <UIcon name="i-lucide-circle-alert" class="size-4 shrink-0" aria-hidden="true" />
      <span>{{ error }}</span>
      <UButton
        type="button"
        color="neutral"
        variant="link"
        size="sm"
        label="Retry"
        @click="emit('retry')"
      />
    </div>

    <template v-else>
      <div v-if="showWords">
        <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">{{ $t('commerce.search.popular') }}</h2>
        <div
          v-if="pending"
          class="mt-3 flex flex-wrap gap-2"
          aria-hidden="true"
        >
          <span
            v-for="item in wordSkeletonCount"
            :key="`word-skeleton-${item}`"
            class="h-11 w-24 animate-pulse rounded-full bg-neutral-200 motion-reduce:animate-none"
            data-search-word-skeleton="true"
          />
        </div>
        <div v-else class="mt-3 flex flex-wrap gap-2">
          <button
            v-for="word in words"
            :key="word"
            type="button"
            class="min-h-11 cursor-pointer rounded-full border border-neutral-200 bg-white px-4 py-2 text-sm text-neutral-700 transition-colors hover:border-neutral-950 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
            :data-search-word="word"
            @click="emit('select', word)"
          >
            {{ word }}
          </button>
        </div>
      </div>

      <div v-if="showRecommendations" :class="recommendationSectionClass">
        <div class="flex items-end justify-between gap-4">
          <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">{{ $t('commerce.search.recommended') }}</h2>
          <span v-if="compact" class="text-xs text-neutral-400">{{ $t('commerce.search.curated') }}</span>
        </div>
        <div
          class="grid grid-cols-2"
          :class="gridClass"
          data-search-recommendations
        >
          <template v-if="pending">
            <ProductCardSkeleton
              v-for="item in skeletonCount"
              :key="`skeleton-${item}`"
              :class="{ 'search-discovery-card--compact': compact }"
            />
          </template>
          <template v-else>
            <ProductCard
              v-for="(product, index) in products"
              :key="product.id || product.slug || index"
              :product="product"
              :analytics-list="{ id: 'search_discovery', name: 'Search discovery' }"
              :analytics-index="index"
              :class="{ 'search-discovery-card--compact': compact }"
              @click="emit('navigate')"
            />
          </template>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'
import type { SearchDiscovery } from '~~/types/search'

const props = defineProps<{
  data: SearchDiscovery
  pending: boolean
  error: string
  compact: boolean
}>()

const emit = defineEmits<{
  select: [keyword: string]
  navigate: []
  retry: []
}>()

const productLimit = computed(() => props.compact ? 4 : 8)
const wordLimit = computed(() => props.compact ? 6 : 10)
const products = computed<ProductCard[]>(() => props.data.products.slice(0, productLimit.value))
const words = computed(() => props.data.words.slice(0, wordLimit.value))
const hasWords = computed(() => words.value.length > 0)
const hasProducts = computed(() => products.value.length > 0)
const showWords = computed(() => props.pending || hasWords.value)
const showRecommendations = computed(() => props.pending || hasProducts.value)
const shouldRender = computed(() => Boolean(props.error) || showWords.value || showRecommendations.value)
const wordSkeletonCount = 4
const skeletonCount = computed(() => productLimit.value)
const recommendationSectionClass = computed(() => showWords.value
  ? props.compact ? 'mt-6' : 'mt-12'
  : '')
const gridClass = computed(() => props.compact
  ? 'mt-3 gap-x-3 gap-y-4'
  : 'mt-4 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4')
</script>

<style scoped>
:deep(.search-discovery-card--compact > div:first-child) {
  aspect-ratio: auto;
  height: clamp(8rem, 20vh, 10rem);
  height: clamp(8rem, 20dvh, 10rem);
}

:deep(.search-discovery-card--compact > div:first-child > img) {
  object-fit: contain;
}

:deep(.search-discovery-card--compact > div:last-child) {
  margin-top: 0.5rem;
}

:deep(.search-discovery-card--compact > div:last-child > p) {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
</style>
