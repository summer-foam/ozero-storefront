<template>
  <section class="mt-10" aria-label="Search results">
    <p class="sr-only" role="status" aria-live="polite">
      {{ statusMessage }}
    </p>

    <ErrorState
      v-if="initialError"
      title="We couldn't load search results"
      :description="initialError"
    >
      <template #actions>
        <UButton type="button" color="neutral" @click="emit('retry')">Try again</UButton>
      </template>
    </ErrorState>

    <ErrorState
      v-else-if="appendError && !products.length"
      title="We couldn't restore search results"
      :description="appendError"
    >
      <template #actions>
        <UButton type="button" color="neutral" @click="emit('retry')">Try again</UButton>
      </template>
    </ErrorState>

    <template v-else-if="products.length">
      <p class="mb-5 text-sm text-neutral-600">{{ resultCountLabel }}</p>
      <CollectionGrid :products="products" :loading="pending" />

      <div v-if="appendError" class="mt-6 flex items-center gap-3" role="alert">
        <p class="text-sm text-neutral-600">{{ appendError }}</p>
        <UButton type="button" color="neutral" variant="outline" size="sm" @click="emit('retry')">
          Try again
        </UButton>
      </div>

      <div v-else-if="hasMore" class="mt-8 flex justify-center">
        <UButton type="button" color="neutral" variant="outline" :loading="pending" @click="emit('loadMore')">
          Load more
        </UButton>
      </div>
    </template>

    <CollectionGrid v-else-if="pending" :products="products" :loading="true" />

    <EmptyState
      v-else
      icon="i-lucide-search-x"
      :title="`No results for “${keyword}”`"
      description="Try another search or explore our recommendations."
    >
      <slot name="discovery" />
    </EmptyState>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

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

const resultCountLabel = computed(() => `${props.totalCount} ${props.totalCount === 1 ? 'result' : 'results'}`)
const statusMessage = computed(() => {
  if (props.pending) return 'Loading search results'
  if (props.initialError || (props.appendError && !props.products.length)) return 'Search results unavailable'
  return `${resultCountLabel.value} for “${props.keyword}”`
})
</script>
