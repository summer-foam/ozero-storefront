<template>
  <div class="grid grid-cols-2 gap-x-4 gap-y-8 transition-all duration-300 md:grid-cols-3" :class="colClass">
    <ProductCard
      v-for="(p, index) in products"
      :key="p.id || p.slug || index"
      :product="p"
      :contain-image="containImages"
      :analytics-list="analyticsList"
      :analytics-index="index"
    />
    <template v-if="loading">
      <ProductCardSkeleton v-for="n in skeletonCount" :key="`sk-${n}`" />
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ProductCard as ProductCardType } from '~~/types/product'
import type { AnalyticsListContext } from '~~/composables/useAnalyticsList'

const props = defineProps<{ products: ProductCardType[]; loading?: boolean; columns?: 3 | 4; containImages?: boolean; analyticsList?: AnalyticsListContext }>()

const colClass = computed(() =>
  props.columns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4',
)

// Show a fuller skeleton row on the initial load, a small top-up while paging.
const skeletonCount = computed(() => (props.products.length ? props.columns ?? 4 : 6))
</script>
