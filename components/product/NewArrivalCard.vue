<template>
  <NuxtLink class="group block w-[72vw] flex-none snap-start sm:w-72 lg:w-auto" :to="`/product/${product.slug}`">
    <div class="relative aspect-[4/5] overflow-hidden bg-neutral-100">
      <span
        v-if="badge"
        class="absolute left-3 top-3 z-10 bg-white px-2 py-1 text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-neutral-900"
    >{{ badge }}</span>
      <NuxtImg
        v-if="product.image"
        :src="product.image"
        :alt="product.title"
        class="absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out"
        :class="product.hoverImage ? 'group-hover:opacity-0' : 'transition-transform group-hover:scale-105'"
      />
      <NuxtImg
        v-if="product.hoverImage"
        :src="product.hoverImage"
        :alt="product.title"
        class="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 ease-out group-hover:opacity-100"
      />
    </div>
    <div class="mt-4">
      <p class="text-xs font-medium uppercase tracking-[0.1em] text-neutral-900">{{ product.title }}</p>
      <p class="mt-1.5 text-sm font-medium text-neutral-900">{{ format(product.price, product.currency) }}</p>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

const { format } = useCurrency()

withDefaults(defineProps<{
  product: ProductCard
  badge?: string
}>(), {
  badge: 'New'
})
</script>
