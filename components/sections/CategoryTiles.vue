<template>
  <section class="bg-neutral-100">
    <div class="container py-16 md:py-24">
      <div class="mb-8">
        <h2 class="text-2xl font-bold tracking-tight md:text-3xl">{{ $t('content.home.shopByCategory') }}</h2>
      </div>
      <!--
        2-column grid on mobile to break the swipe-carousel rhythm of the
        neighbouring sections (Best Sellers / New Arrivals), reducing swipe
        fatigue; 4-up single row from lg.
      -->
      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <NuxtLinkLocale
          v-for="item in items"
          :key="item.slug"
          :to="`/collections/${item.slug}`"
          class="group relative block aspect-[3/4] overflow-hidden rounded-lg bg-neutral-100"
        >                     
          <NuxtImg
            v-if="item.image"
            :src="item.image"
            :alt="item.label"
            width="1086"
            height="1448"
            sizes="50vw lg:25vw"
            format="webp"
            loading="lazy"
            decoding="async"
            class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div v-else :class="item.bgClass" class="absolute inset-0 transition-transform duration-500 group-hover:scale-105" />
          <!-- Bottom-weighted readability scrim: strong anchor behind the label
               (kept uniform across every tile) so white text stays legible even
               over bright/cluttered photo areas like snow. -->
          <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 via-35% to-transparent" />
          <div class="absolute bottom-0 left-0 p-5">
            <p class="text-sm font-bold uppercase tracking-[0.1em] text-white">{{ item.label }}</p>
            <p class="mt-1 text-xs text-white/80">{{ item.sublabel }}</p>
          </div>
        </NuxtLinkLocale>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  items: { label: string; sublabel: string; slug: string; bgClass: string; image?: string }[]
}>()
</script>
