<template>
  <article ref="analyticsElement" class="group min-w-0">
    <div class="relative aspect-[4/5] overflow-hidden bg-neutral-100">
      <NuxtLinkLocale :to="`/product/${state.product.slug}`" class="block h-full" :aria-label="`${$t('commerce.pdp.viewProduct')}: ${state.product.title}`" @click="select">
        <NuxtImg v-if="image" :src="image" :alt="state.product.title" class="size-full object-contain" sizes="74vw sm:38vw lg:23vw" loading="lazy" />
      </NuxtLinkLocale>
      <div class="absolute inset-x-1 bottom-1 bg-white/95 p-3 shadow-sm backdrop-blur-sm md:translate-y-[calc(100%+4px)] md:transition-transform md:group-hover:translate-y-0 md:group-focus-within:translate-y-0">
        <button v-if="!state.open" type="button" class="h-11 w-full bg-[#333] px-3 text-xs uppercase tracking-[0.1em] text-white" @click="controller.openOptions(state.product.id)">
          {{ $t('commerce.pdp.chooseOptions') }}
        </button>
        <div v-else>
          <button type="button" class="absolute right-2 top-2 p-2 text-lg leading-none" :aria-label="$t('commerce.pdp.closeOptions')" @click="controller.closeOptions(state.product.id)">×</button>
          <p v-if="state.pending" class="py-3 text-center text-xs">{{ $t('commerce.pdp.loadingOptions') }}</p>
          <div v-else-if="state.error" class="text-center">
            <p class="text-xs text-red-700">{{ $t(state.error) }}</p>
            <button type="button" class="mt-2 text-xs underline" @click="controller.retry(state.product.id)">{{ $t('copy.retry_zkouah') }}</button>
          </div>
          <template v-else-if="state.detail">
            <div v-if="state.detail.colors.length" class="flex flex-wrap gap-2" :aria-label="$t('commerce.pdp.chooseColor')">
              <button v-for="color in state.detail.colors" :key="color.id" type="button" class="size-8 rounded-full border border-neutral-300 p-0.5" :class="state.purchase.selectedColor === color.id ? 'ring-2 ring-neutral-900' : ''" :aria-label="color.name" :aria-pressed="state.purchase.selectedColor === color.id" @click="controller.selectColor(state.product.id, color.id)">
                <span class="block size-full rounded-full" :style="{ background: color.swatch || '#ddd' }" />
              </button>
            </div>
            <div v-if="state.detail.sizes.length" class="mt-3 flex flex-wrap gap-1.5" :aria-label="$t('commerce.pdp.chooseSize')">
              <button v-for="size in state.detail.sizes" :key="size.id" type="button" class="min-w-9 border border-neutral-300 px-2 py-1.5 text-xs" :class="state.purchase.selectedSize === size.id ? 'border-neutral-900 bg-neutral-900 text-white' : ''" :aria-pressed="state.purchase.selectedSize === size.id" :disabled="state.purchase.unavailableSizes.includes(size.id)" @click="controller.selectSize(state.product.id, size.id)">{{ size.label }}</button>
            </div>
            <button type="button" class="mt-3 h-11 w-full bg-[#333] px-3 text-xs uppercase tracking-[0.1em] text-white disabled:opacity-50" :disabled="!state.purchase.isActionable || state.adding" @click="controller.add(state.product.id)">
              {{ state.adding ? $t('commerce.pdp.quickAddPending') : $t('commerce.pdp.quickAdd') }}
            </button>
            <p v-if="state.purchase.addError" class="mt-2 text-xs text-red-700" role="status">{{ $t(state.purchase.addError) }}</p>
          </template>
        </div>
      </div>
    </div>
    <NuxtLinkLocale :to="`/product/${state.product.slug}`" class="mt-3 block text-sm font-medium" @click="select">{{ state.product.title }}</NuxtLinkLocale>
    <p class="mt-1 text-sm text-neutral-600">{{ state.detail ? state.purchase.priceLabel : format(state.product.price, state.product.currency) }}</p>
  </article>
</template>

<script setup lang="ts">
import type { ProductRecommendationState, ProductRecommendationsController } from '~~/composables/useProductRecommendations'

const props = defineProps<{ state: ProductRecommendationState, controller: ProductRecommendationsController, index?: number }>()
const image = computed(() => props.state.purchase.needsColor && !props.state.purchase.selectedColor
  ? props.state.product.image
  : props.state.purchase.selectedImage || props.state.product.image)
const analyticsElement = ref<HTMLElement | null>(null)
const { select } = useAnalyticsList({ element: analyticsElement, product: () => props.state.product, list: () => ({ id: 'pdp_related', name: 'Related products' }), index: () => props.index ?? 0 })
const { format } = useCurrency()
</script>
