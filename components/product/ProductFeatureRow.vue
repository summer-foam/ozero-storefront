<template>
  <section v-if="features.length" class="container py-16">
    <div class="grid grid-cols-2 gap-8 md:grid-cols-4">
      <div v-for="(feature, index) in features" :key="index" class="text-center">
        <UIcon :name="feature.icon" class="mx-auto mb-3 size-7 text-neutral-900" />
        <p class="text-sm font-semibold">{{ feature.title }}</p>
        <p class="mt-1 text-xs leading-relaxed text-neutral-500">{{ feature.description }}</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductFeature } from '~~/types/product'

defineProps<{ features: ProductFeature[] }>()
</script>
