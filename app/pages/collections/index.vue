<template>
  <div>
    <section class="container py-10">
      <h1 class="text-2xl font-semibold">All Collections</h1>
      <p class="mt-2 text-sm text-neutral-500">Explore every category in the OZERO range.</p>
    </section>
    <CategoryTiles :items="categories" />
  </div>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'All Collections — OZERO',
  description: 'Browse every glove collection from OZERO.',
})

const categories = [
  { label: 'Winter Gloves', sublabel: '12 styles', slug: 'winter-gloves', bgClass: 'bg-gradient-to-br from-neutral-200 to-neutral-300' },
  { label: 'Sport & Training', sublabel: '8 styles', slug: 'sport', bgClass: 'bg-gradient-to-br from-neutral-200 to-green-100' },
  { label: 'Accessories', sublabel: '6 styles', slug: 'accessories', bgClass: 'bg-gradient-to-br from-neutral-200 to-amber-100' },
]
</script>
