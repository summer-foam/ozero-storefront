<template>
  <section class="bg-neutral-50">
    <div class="container py-16 md:py-24">
      <div class="mb-8 flex items-end justify-between">
        <h2 class="text-2xl font-bold tracking-tight md:text-3xl">Shop by Category</h2>
        <NuxtLink class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline" to="/collections">View All</NuxtLink>
      </div>
      <!--
        Mobile: horizontal snap-scroll carousel (matches BestSellersSection track recipe).
        -mx-2 px-2 bleeds the track to the container edge so the first tile aligns with the
        heading while overflow clips cleanly; scrollbar is hidden. Tiles are 70% wide + shrink-0
        so the next tile peeks, signalling swipeability.
        Desktop (sm+): reverts to the original 3-up grid, no scroll, no peek.
      -->
      <div
        class="-mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-2 scroll-smooth px-2 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:snap-none sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0"
      >
        <NuxtLink
          v-for="item in items"
          :key="item.slug"
          :to="`/collections/${item.slug}`"
          class="group relative block aspect-[3/4] w-[70%] shrink-0 snap-start overflow-hidden bg-neutral-100 sm:w-auto"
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
            <p class="text-sm font-bold uppercase tracking-[0.1em] text-white">{{ item.label }}</p>
            <p class="mt-1 text-xs text-white/70">{{ item.sublabel }}</p>
          </div>
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  items: { label: string; sublabel: string; slug: string; bgClass: string; image?: string }[]
}>()
</script>
