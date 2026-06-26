<template>
  <div class="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3">
    <ProductCard v-for="p in products" :key="p.id" :product="p" />
    <template v-if="loading">
      <ProductCardSkeleton v-for="n in skeletonCount" :key="`sk-${n}`" />
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ProductCard as ProductCardType } from '~~/types/product'

const props = defineProps<{ products: ProductCardType[]; loading?: boolean }>()

// Show a fuller skeleton row on the initial load, a small top-up while paging.
const skeletonCount = computed(() => (props.products.length ? 3 : 6))
</script>
