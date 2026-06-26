<template>
  <div>
    <section class="container py-10">
      <h1 class="text-2xl font-semibold">All Collections</h1>
      <p class="mt-2 text-sm text-neutral-500">Explore every category in the OZERO range.</p>
    </section>

    <div v-if="pending" class="container grid grid-cols-2 gap-4 pb-16 lg:grid-cols-4">
      <SkeletonBlock v-for="n in 4" :key="n" class="aspect-[3/4] rounded-lg" />
    </div>
    <EmptyState
      v-else-if="!tiles.length"
      icon="i-lucide-layers"
      title="No collections yet"
      description="Check back soon for new categories."
    />
    <CategoryTiles v-else :items="tiles" />
  </div>
</template>

<script setup lang="ts">
import { mapCategory } from '~~/services/adapters/category.adapter'

useSeoMeta({
  title: 'All Collections — OZERO',
  description: 'Browse every glove collection from OZERO.',
})

const { data, pending } = await useAsyncData('collections-index', () => getCategories())

const PLACEHOLDER_BG = 'bg-gradient-to-br from-neutral-200 to-neutral-300'

const tiles = computed(() =>
  (data.value ?? []).map(mapCategory).map(c => ({
    label: c.title,
    sublabel: c.productCount ? `${c.productCount} styles` : '',
    slug: c.slug,
    bgClass: PLACEHOLDER_BG,
    image: c.image,
  })),
)
</script>
