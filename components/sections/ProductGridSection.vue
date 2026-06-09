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
      <ProductCard v-for="item in displayed" :key="item.id" :product="item" />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

const props = defineProps<{
  title?: string
  viewAllTo?: string
  products?: ProductCard[]
}>()

const placeholders: ProductCard[] = [
  { id: 'p1', slug: 'thermal-gloves', title: 'Thermal Gloves', image: 'https://images.unsplash.com/photo-1675652807734-fdfbfea4fc4e?w=600&q=80&fit=crop&auto=format', price: 380, currency: 'HKD' },
  { id: 'p2', slug: 'touchscreen-gloves', title: 'Touchscreen Running Gloves', image: 'https://images.unsplash.com/photo-1517212822456-e33c70f5b6c3?w=600&q=80&fit=crop&auto=format', price: 320, currency: 'HKD' },
  { id: 'p3', slug: 'ski-gloves', title: 'Insulated Ski Gloves', image: 'https://images.unsplash.com/photo-1739606944845-2f668669bf83?w=600&q=80&fit=crop&auto=format', price: 580, currency: 'HKD' },
  { id: 'p4', slug: 'liner-gloves', title: 'Liner Gloves', image: 'https://images.unsplash.com/photo-1516659654920-14d41d924383?w=600&q=80&fit=crop&auto=format', price: 220, currency: 'HKD' },
]

const displayed = computed(() => (props.products?.length ? props.products : placeholders))
</script>
