<template>
  <NuxtLinkLocale class="group block w-[72vw] flex-none snap-start sm:w-72 lg:w-auto" :to="`/product/${product.slug}`" @click="select">
    <div
      ref="analyticsElement"
      class="relative aspect-[4/5] overflow-hidden bg-neutral-100"
      :class="elevated ? 'rounded-lg shadow-[0_6px_18px_rgba(0,0,0,0.08)] transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:-translate-y-1' : ''"
    >
      <span
        v-if="badge"
        class="absolute left-3 top-3 z-10 bg-white px-2 py-1 text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-neutral-900"
    >{{ badge }}</span>
      <NuxtImg
        v-if="product.image"
        :src="product.image"
        :alt="product.title"
        class="absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out"
        :class="product.hoverImage ? 'group-hover:opacity-0' : 'transition-transform group-hover:scale-105'"
      />
      <NuxtImg
        v-if="product.hoverImage"
        :src="product.hoverImage"
        :alt="product.title"
        class="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 ease-out group-hover:opacity-100"
      />
    </div>
    <div class="mt-4">
      <p class="text-xs font-medium uppercase tracking-[0.1em] text-neutral-900">{{ product.title }}</p>
      <div class="mt-1.5 flex items-center gap-2">
        <span class="text-sm font-medium text-neutral-900">{{ format(product.price, product.currency) }}</span>
        <span
          v-if="product.originalPrice && product.originalPrice > product.price"
          class="text-sm font-normal text-neutral-400 line-through"
        >
          {{ format(product.originalPrice, product.currency) }}
        </span>
      </div>
    </div>
  </NuxtLinkLocale>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'
import type { AnalyticsListContext } from '~~/composables/useAnalyticsList'

const { format } = useCurrency()

// `elevated` opts the card into the floating shadow + hover-lift treatment.
// Default off so PLP/other reuse keeps the flat editorial look; the homepage
// sections pass it through.
const props = withDefaults(defineProps<{
  product: ProductCard
  badge?: string
  elevated?: boolean
  analyticsList?: AnalyticsListContext
  analyticsIndex?: number
}>(), {
  badge: 'New',
  elevated: false,
  analyticsList: undefined,
  analyticsIndex: 0,
})
const analyticsElement = ref<HTMLElement | null>(null)
const { select } = useAnalyticsList({ element: analyticsElement, product: () => props.product, list: () => props.analyticsList, index: () => props.analyticsIndex ?? 0 })
</script>
