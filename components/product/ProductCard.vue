<template>
  <NuxtLink class="group block" :to="`/product/${product.slug}`">
    <div class="aspect-[3/4] overflow-hidden bg-neutral-100">
      <NuxtImg
        v-if="product.image"
        :src="product.image"
        :alt="product.title"
        class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
    </div>
    <div class="mt-3">
      <p class="text-sm font-semibold leading-snug">{{ product.title }}</p>
      <div class="mt-1 flex items-center gap-2">
        <span class="text-sm text-neutral-500">{{ format(product.price, product.currency) }}</span>
        <span
          v-if="product.originalPrice && product.originalPrice > product.price"
          class="text-sm text-neutral-400 line-through"
        >
          {{ format(product.originalPrice, product.currency) }}
        </span>
      </div>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

const { format } = useCurrency()

defineProps<{
  product: ProductCard
}>()
</script>
