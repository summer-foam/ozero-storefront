<template>
  <div ref="analyticsElement" class="group w-[72vw] flex-none snap-start sm:w-72 lg:w-[calc((100%-2rem)/3)]">
    <NuxtLinkLocale class="block" :to="`/product/${product.slug}`" @click="select">
      <div
        class="relative aspect-[3/4] overflow-hidden bg-neutral-100"
        :class="elevated ? 'rounded-lg shadow-[0_6px_18px_rgba(0,0,0,0.08)] transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:-translate-y-1' : ''"
      >
        <span
          v-if="product.badge"
          class="absolute left-3 top-3 z-10 bg-white/90 px-2 py-1 text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-neutral-900"
        >{{ product.badge }}</span>
        <NuxtImg
          v-if="activeImage"
          :src="activeImage"
          :alt="product.title"
          class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
    </NuxtLinkLocale>
    <div class="mt-3">
      <NuxtLinkLocale :to="`/product/${product.slug}`" @click="select">
        <p class="text-xs font-medium uppercase tracking-[0.1em] text-neutral-900">{{ product.title }}</p>
      </NuxtLinkLocale>
      <div class="mt-1.5 flex items-center gap-2">
        <span class="text-sm font-medium text-neutral-900">{{ format(product.price, product.currency) }}</span>
        <span
          v-if="product.originalPrice && product.originalPrice > product.price"
          class="text-sm font-normal text-neutral-400 line-through"
        >
          {{ format(product.originalPrice, product.currency) }}
        </span>
      </div>
      <div v-if="product.colors?.length" class="mt-3 flex items-center gap-2">
        <button
          v-for="color in product.colors"
          :key="color.name"
          type="button"
          class="relative h-4 w-4 rounded-full border border-neutral-300 transition before:absolute before:-inset-1 before:content-['']"
          :class="color.name === activeColor ? 'ring-1 ring-neutral-900 ring-offset-1' : ''"
          :style="{ backgroundColor: color.hex }"
          :title="color.name"
          :aria-label="color.name"
          @mouseenter="activeColor = color.name"
          @focusin="activeColor = color.name"
          @click.stop="activeColor = color.name"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BestSeller } from '~~/types/product'
import type { AnalyticsListContext } from '~~/composables/useAnalyticsList'

// `elevated` opts the card into the floating shadow + hover-lift treatment.
// Default off so PLP/other reuse keeps the flat editorial look; the homepage
// sections pass it through.
const props = withDefaults(defineProps<{ product: BestSeller; elevated?: boolean; analyticsList?: AnalyticsListContext; analyticsIndex?: number }>(), {
  elevated: false,
  analyticsList: undefined,
  analyticsIndex: 0,
})

const { format } = useCurrency()
const analyticsElement = ref<HTMLElement | null>(null)
const { select } = useAnalyticsList({ element: analyticsElement, product: () => props.product, list: () => props.analyticsList, index: () => props.analyticsIndex ?? 0 })

const activeColor = ref(props.product.colors?.[0]?.name ?? '')

// Hovering (desktop) or tapping (touch) a swatch swaps the main image; fall back to the card's default image.
const activeImage = computed(() => {
  const match = props.product.colors?.find(c => c.name === activeColor.value)
  return match?.image || props.product.image
})
</script>
