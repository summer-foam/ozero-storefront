<template>
  <section class="container py-16">
    <div class="mb-8 flex items-baseline justify-between">
      <h2 v-if="title" class="text-xl font-bold tracking-tight">{{ title }}</h2>
      <NuxtLinkLocale
        v-if="viewAllTo"
        class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline"
        :to="viewAllTo"
      >{{ $t('content.home.shopAll') }}</NuxtLinkLocale>
    </div>
    <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <ProductCard v-for="item in products" :key="item.id" :product="item" />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

withDefaults(defineProps<{
  title?: string
  viewAllTo?: string
  products?: ProductCard[]
}>(), {
  products: () => []
})
</script>
