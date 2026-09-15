<template>
  <section class="mt-12 pb-10" :aria-label="$t('commerce.search.results')">
    <p class="sr-only" role="status" aria-live="polite">
      {{ statusMessage }}
    </p>

    <ErrorState
      v-if="initialError"
      class="border border-neutral-200 bg-neutral-50"
      :title="$t('copy.weCouldnTLoadSearchResults_1fao6fr')"
      :description="initialError"
    >
      <template #actions>
        <UButton type="button" color="neutral" @click="emit('retry')">{{ $t('common.actions.retry') }}</UButton>
      </template>
    </ErrorState>

    <ErrorState
      v-else-if="appendError && !products.length"
      class="border border-neutral-200 bg-neutral-50"
      :title="$t('copy.weCouldnTRestoreSearchResults_1nz26zr')"
      :description="appendError"
    >
      <template #actions>
        <UButton type="button" color="neutral" @click="emit('retry')">{{ $t('common.actions.retry') }}</UButton>
      </template>
    </ErrorState>

    <template v-else-if="products.length">
      <header class="mb-7 flex items-end justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">{{ $t('commerce.product.products') }}</p>
          <h2 class="mt-1 text-lg font-semibold tracking-tight text-neutral-950">{{ resultCountLabel }}</h2>
        </div>
      </header>
      <CollectionGrid :products="products" :loading="pending" :columns="4" :analytics-list="{ id: 'search_results', name: 'Search results' }" />
      <p class="mt-6 text-center text-sm text-neutral-500" data-search-loaded-count>
        {{ $t('commerce.search.loadedCount', { loaded: products.length, total: totalCount }) }}
      </p>

      <div
        v-if="appendError"
        class="mt-8 flex flex-col items-start gap-3 border border-neutral-200 bg-neutral-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        role="alert"
      >
        <p class="text-sm text-neutral-700">{{ appendError }}</p>
        <UButton type="button" color="neutral" variant="outline" size="sm" class="min-h-11" :loading="pending" :disabled="pending" @click="emit('retry')">
          {{ $t('common.actions.retry') }}
        </UButton>
      </div>

      <div v-else-if="hasMore" class="mt-12 flex justify-center border-t border-neutral-200 pt-8">
        <UButton
          type="button"
          color="neutral"
          variant="outline"
          size="lg"
          class="w-64 max-w-full justify-center"
          :loading="pending"
          :disabled="pending"
          @click="emit('loadMore')"
        >
          {{ $t('commerce.collection.loadMore') }}
        </UButton>
      </div>
    </template>

    <div v-else-if="pending">
      <div class="mb-7 border-b border-neutral-200 pb-4" aria-hidden="true">
        <div class="h-3 w-20 animate-pulse bg-neutral-200 motion-reduce:animate-none" />
        <div class="mt-2 h-5 w-28 animate-pulse bg-neutral-200 motion-reduce:animate-none" />
      </div>
      <CollectionGrid :products="products" :loading="true" :columns="4" />
    </div>

    <div v-else class="border-t border-neutral-200">
      <EmptyState
        icon="i-lucide-search-x"
        :title="`No results for “${keyword}”`"
        description="Try another search or explore our recommendations."
      />
      <div class="border-t border-neutral-200">
        <slot name="discovery" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ProductCard } from '~~/types/product'

const { t } = useI18n()

const props = defineProps<{
  keyword: string
  products: ProductCard[]
  totalCount: number
  pending: boolean
  initialError: string
  appendError: string
  hasMore: boolean
}>()

const emit = defineEmits<{
  retry: []
  loadMore: []
}>()

const resultCountLabel = computed(() => t('commerce.search.resultCount', { count: props.totalCount }, props.totalCount))
const statusMessage = computed(() => {
  if (props.pending && props.products.length) return t('commerce.search.loadingMore')
  if (props.pending) return t('commerce.search.loadingResults')
  if (props.initialError || (props.appendError && !props.products.length)) return t('commerce.search.resultsUnavailable')
  return t('commerce.search.resultAnnouncement', { results: resultCountLabel.value, keyword: props.keyword })
})
</script>
