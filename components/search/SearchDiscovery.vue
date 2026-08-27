<template>
  <section class="mt-8" aria-label="Search discovery">
    <div>
      <h2 class="text-sm font-semibold text-neutral-950">Popular searches</h2>
      <div v-if="data.words.length" class="mt-3 flex flex-wrap gap-2">
        <button
          v-for="word in data.words"
          :key="word"
          type="button"
          class="rounded-full border border-neutral-200 px-3 py-1.5 text-sm text-neutral-700 transition-colors hover:border-neutral-400 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
          :data-search-word="word"
          @click="emit('select', word)"
        >
          {{ word }}
        </button>
      </div>
    </div>

    <div class="mt-8">
      <h2 class="text-sm font-semibold text-neutral-950">Recommended for you</h2>
      <div class="mt-4 grid grid-cols-2 gap-x-4 gap-y-6" :class="gridClass">
        <template v-if="pending">
          <ProductCardSkeleton v-for="item in skeletonCount" :key="`skeleton-${item}`" />
        </template>
        <template v-else>
          <ProductCard
            v-for="(product, index) in products"
            :key="product.id || product.slug || index"
            :product="product"
          />
        </template>
      </div>
    </div>

    <div
      v-if="error"
      class="mt-5 flex items-center gap-2 text-sm text-neutral-600"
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
  retry: []
}>()

const productLimit = computed(() => props.compact ? 4 : 8)
const products = computed<ProductCard[]>(() => props.data.products.slice(0, productLimit.value))
const skeletonCount = computed(() => productLimit.value)
const gridClass = computed(() => props.compact ? 'sm:grid-cols-4' : 'sm:grid-cols-3 lg:grid-cols-4')
</script>
