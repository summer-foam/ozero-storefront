<template>
  <section v-if="products.length" class="py-12" aria-labelledby="product-recommendations-title">
    <div class="mb-5 flex items-center justify-between px-4 lg:px-8">
      <h2 id="product-recommendations-title" class="text-xl font-normal">{{ title }}</h2>
      <div class="hidden gap-2 sm:flex">
        <button type="button" class="flex size-11 items-center justify-center border border-neutral-300" :aria-label="$t('commerce.pdp.previous')" @click="scroll(-1)"><UIcon name="i-lucide-arrow-left" /></button>
        <button type="button" class="flex size-11 items-center justify-center border border-neutral-300" :aria-label="$t('commerce.pdp.next')" @click="scroll(1)"><UIcon name="i-lucide-arrow-right" /></button>
      </div>
    </div>
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- A named focusable scroll region uses arrows to scroll, not to activate an action. -->
    <div ref="rail" class="flex snap-x snap-mandatory gap-1 overflow-x-auto px-4 pb-3 lg:px-8" role="region" :aria-label="title" tabindex="0" @keydown.left.prevent="scroll(-1)" @keydown.right.prevent="scroll(1)">
      <ProductRecommendationCard v-for="(state, index) in controller.items" :key="state.product.id" :state="state" :index="index" :controller="controller" class="w-[74%] shrink-0 snap-start sm:w-[38%] lg:w-[calc((100%_-_16px)/4.5)]" />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'
import type { ProductRecommendationsController } from '~~/composables/useProductRecommendations'

defineProps<{ products: readonly ProductCard[], controller: ProductRecommendationsController, title: string }>()
const rail = ref<HTMLElement | null>(null)
function scroll(direction: -1 | 1) {
  rail.value?.scrollBy({ left: direction * rail.value.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}
</script>
