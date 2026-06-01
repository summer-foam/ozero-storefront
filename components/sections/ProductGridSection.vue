<template>
  <section class="container py-16">
    <div class="mb-8 flex items-baseline justify-between">
      <h2 v-if="title" class="text-xl font-bold tracking-tight">{{ title }}</h2>
      <NuxtLink
        v-if="viewAllTo"
        class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline"
        :to="viewAllTo"
      >Shop All</NuxtLink>
    </div>
    <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <ProductCard v-for="item in placeholders" :key="item.id" :product="item" />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

defineProps<{
  title?: string
  viewAllTo?: string
}>()

const placeholders: ProductCard[] = [
  { id: 'p1', slug: 'thermal-gloves', title: 'Thermal Gloves', image: '', price: 380, currency: 'HKD' },
  { id: 'p2', slug: 'touchscreen-gloves', title: 'Touchscreen Running Gloves', image: '', price: 320, currency: 'HKD' },
  { id: 'p3', slug: 'ski-gloves', title: 'Insulated Ski Gloves', image: '', price: 580, currency: 'HKD' },
  { id: 'p4', slug: 'liner-gloves', title: 'Liner Gloves', image: '', price: 220, currency: 'HKD' },
]
</script>
