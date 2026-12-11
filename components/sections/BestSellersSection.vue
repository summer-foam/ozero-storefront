<template>
  <section :class="tone === 'warm' ? 'bg-stone-100' : undefined">
    <div class="container py-16 md:py-24">
      <div class="mb-8 flex items-end justify-between gap-4">
        <div class="max-w-xl">
          <h2 v-if="title" class="text-2xl font-bold tracking-tight md:text-3xl">{{ title }}</h2>
          <p v-if="subtitle" class="mt-2 text-sm text-neutral-500">{{ subtitle }}</p>
        </div>
        <div class="flex shrink-0 items-center gap-4">
          <NuxtLinkLocale
            v-if="viewAllTo"
            class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline transition-colors hover:text-neutral-900"
            :class="{ 'hidden sm:inline': !viewAllOnMobile }"
            :to="viewAllTo"
            :aria-label="title ? `${$t('content.home.shopAll')} ${title}` : undefined"
          >{{ $t('content.home.shopAll') }}</NuxtLinkLocale>
          <div class="hidden items-center gap-2 md:flex">
            <button
              type="button"
              :aria-label="$t('copy.previous_1t5jxvs')"
              class="flex h-9 w-9 items-center justify-center border border-neutral-300 text-neutral-700 transition hover:border-neutral-900 hover:text-neutral-900"
              @click="scrollBy(-1)"
            >&#8249;</button>
            <button
              type="button"
              :aria-label="$t('copy.next_1padbm0')"
              class="flex h-9 w-9 items-center justify-center border border-neutral-300 text-neutral-700 transition hover:border-neutral-900 hover:text-neutral-900"
              @click="scrollBy(1)"
            >&#8250;</button>
          </div>
        </div>
      </div>

      <!--
        -mx-2 px-2 bleeds the scroll track 8px past the container on each side, then pads it
        back so the first/last cards stay aligned to the heading while the overflow-x clip
        boundary clears the default-selected swatch's ring offset (otherwise clipped on the
        edge cards). scroll-px-2 keeps snap-start aligned to the padded edge.
      -->
      <div
        ref="track"
        class="-mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-2 scroll-smooth px-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        :class="elevated ? 'py-4' : 'pb-2'"
      >
        <BestSellerCard v-for="(item, index) in products" :key="item.id" :product="item" :elevated="elevated" :analytics-list="analyticsList" :analytics-index="index" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { BestSeller } from '~~/types/product'
import type { AnalyticsListContext } from '~~/composables/useAnalyticsList'

withDefaults(defineProps<{
  title?: string
  subtitle?: string
  viewAllTo?: string
  viewAllOnMobile?: boolean
  tone?: 'warm'
  products?: BestSeller[]
  analyticsList?: AnalyticsListContext
  // Opt the cards into the floating shadow + hover-lift treatment (homepage only).
  // When on, the scroll track also gains vertical padding so the shadow/lift
  // isn't clipped by overflow-x-auto.
  elevated?: boolean
}>(), {
  products: () => [],
  elevated: false,
  analyticsList: undefined,
  title: undefined,
  subtitle: undefined,
  viewAllTo: undefined,
  tone: undefined,
})

const track = ref<HTMLElement | null>(null)

function scrollBy(direction: number) {
  const el = track.value
  if (!el) return
  // Page by one full viewport so the lg 4-up layout advances cleanly to the next
  // group of 4 (track padding nets out: 4 cards + 4 gaps === clientWidth); snap-mandatory
  // lands on the next card-start on smaller breakpoints.
  el.scrollBy({ left: direction * el.clientWidth, behavior: 'smooth' })
}
</script>
