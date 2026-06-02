<template>
  <section class="container py-16">
    <div class="mb-8 flex items-baseline justify-between">
      <h2 class="text-xl font-bold tracking-tight">Shop by Category</h2>
      <NuxtLink class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline" to="/collections">View All</NuxtLink>
    </div>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <NuxtLink
        v-for="item in items"
        :key="item.slug"
        :to="`/collections/${item.slug}`"
        class="group relative block aspect-[3/4] overflow-hidden bg-neutral-100"
      >
        <NuxtImg
          v-if="item.image"
          :src="item.image"
          :alt="item.label"
          class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div v-else :class="item.bgClass" class="absolute inset-0 transition-transform duration-500 group-hover:scale-105" />
        <div class="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div class="absolute bottom-0 left-0 p-5">
          <p class="text-sm font-bold uppercase tracking-[0.08em] text-white">{{ item.label }}</p>
          <p class="mt-1 text-xs text-white/70">{{ item.sublabel }}</p>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  items: { label: string; sublabel: string; slug: string; bgClass: string; image?: string }[]
}>()
</script>
