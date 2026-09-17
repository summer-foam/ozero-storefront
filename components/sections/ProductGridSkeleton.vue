<template>
  <!-- Mirrors ProductGridSection.vue: container py-16, header row, then the product grid. -->
  <section class="container py-16">
    <!-- Header row (real: mb-8 flex items-baseline justify-between) -->
    <div class="mb-8 flex items-baseline justify-between">
      <!-- Real heading when a title is known, otherwise a skeleton heading. -->
      <h2 v-if="title" class="text-xl font-bold tracking-tight">{{ title }}</h2>
      <SkeletonBlock v-else class="h-6 w-40 rounded" />
    </div>
    <!-- Grid (real: grid grid-cols-2 gap-4 md:grid-cols-4) -->
    <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <ProductCardSkeleton v-for="n in count" :key="n" />
    </div>
  </section>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  // Number of placeholder cards (default matches the 4-col grid).
  count?: number
  // Optional real heading; when omitted, a skeleton heading is shown.
  title?: string
}>(), {
  count: 4,
  title: undefined,
})
</script>
