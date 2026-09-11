<template>
  <section class="container py-16 md:py-24">
    <div class="mb-8 max-w-xl">
      <h2 v-if="title" class="text-2xl font-bold tracking-tight md:text-3xl">{{ title }}</h2>
      <p v-if="subtitle" class="mt-2 text-sm text-neutral-500">{{ subtitle }}</p>
    </div>

    <!--
      Mobile: horizontal scroll-snap carousel like Best Sellers (swipe through all 8
      cards at 72vw). At lg it switches to a static 4-column editorial grid, where the
      5th-8th cards are hidden (`lg:hidden`) so the desktop grid shows exactly 4 large
      cards. The -mx-2/px-2 bleed clears the card hover/ring on the edges; resets at lg.
    -->
    <div
      class="-mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-2 scroll-smooth px-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-x-6 lg:overflow-x-visible lg:px-0 lg:pb-0"
      :class="elevated ? 'py-4 lg:py-0' : 'pb-2'"
    >
      <NewArrivalCard
        v-for="(item, index) in products"
        :key="item.id"
        :product="item"
        :elevated="elevated"
        :analytics-list="analyticsList"
        :analytics-index="index"
        :class="index >= 4 ? 'lg:hidden' : ''"
      />
    </div>

    <div v-if="viewAllTo" class="mt-12 flex justify-center">
      <NuxtLinkLocale
        :to="viewAllTo"
        class="inline-flex items-center justify-center border border-neutral-900 px-10 py-3 text-xs font-medium uppercase tracking-[0.15em] text-neutral-900 transition-colors duration-300 hover:bg-neutral-900 hover:text-white"
        :aria-label="title ? `Shop all ${title}` : undefined"
      >{{ $t('content.home.shopAll') }}</NuxtLinkLocale>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'
import type { AnalyticsListContext } from '~~/composables/useAnalyticsList'

withDefaults(defineProps<{
  title?: string
  subtitle?: string
  viewAllTo?: string
  products?: ProductCard[]
  analyticsList?: AnalyticsListContext
  // Opt the cards into the floating shadow + hover-lift treatment (homepage only).
  // When on, the scroll track gains vertical padding (reset at lg where the grid
  // doesn't clip) so the shadow/lift isn't clipped by overflow-x-auto.
  elevated?: boolean
}>(), {
  products: () => [],
  elevated: false,
  analyticsList: undefined,
  title: undefined,
  subtitle: undefined,
  viewAllTo: undefined,
})
</script>
