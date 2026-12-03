<template>
  <article
    ref="analyticsElement"
    class="group block"
    @pointerenter="prepareHoverImage"
    @focusin="prepareHoverImage"
  >
    <div class="relative aspect-[3/4] overflow-hidden bg-white">
      <NuxtLinkLocale
        :to="productUrl"
        class="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900"
        :aria-label="`View ${product.title}`"
        @click="select"
      >
        <NuxtImg
          v-if="product.image"
          :src="product.image"
          :alt="product.title"
          loading="lazy"
          decoding="async"
          sizes="sm:100vw md:50vw lg:33vw xl:25vw 2xl:20vw"
          width="900"
          height="1200"
          format="webp"
          quality="76"
          :fit="containImage ? 'contain' : undefined"
          :modifiers="containImage ? { background: 'white' } : undefined"
          class="absolute inset-0 h-full w-full transition duration-500 motion-reduce:transition-none"
          :class="[containImage ? 'object-contain' : 'object-cover group-hover:scale-105', product.hoverImage ? 'group-hover:opacity-0' : '']"
        />
        <NuxtImg
          v-if="product.hoverImage && hoverImageReady"
          :src="product.hoverImage"
          :alt="`${product.title} alternate view`"
          loading="lazy"
          decoding="async"
          sizes="sm:100vw md:50vw lg:33vw xl:25vw 2xl:20vw"
          width="900"
          height="1200"
          format="webp"
          quality="76"
          :fit="containImage ? 'contain' : undefined"
          :modifiers="containImage ? { background: 'white' } : undefined"
          class="absolute inset-0 h-full w-full opacity-0 transition duration-500 group-hover:opacity-100 motion-reduce:transition-none"
          :class="containImage ? 'object-contain' : 'object-cover group-hover:scale-105'"
        />
      </NuxtLinkLocale>

      <div class="absolute inset-x-3 bottom-3 translate-y-0 opacity-100 transition duration-200 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100 motion-reduce:transition-none">
        <button
          v-if="product.available && product.quickAdd"
          type="button"
          data-card-action
          class="flex h-11 w-full items-center justify-center bg-white/95 px-4 text-xs font-semibold tracking-[0.1em] text-neutral-950 shadow-sm backdrop-blur-sm transition active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 motion-reduce:transition-none"
          :aria-label="`Quick add ${product.title} to bag`"
          @click="quickAdd"
        >
          {{ $t('commerce.product.quickAdd') }}
        </button>
        <NuxtLinkLocale
          v-else-if="product.available"
          :to="productUrl"
          data-card-action
          class="flex h-11 w-full items-center justify-center bg-white/95 px-4 text-xs font-semibold tracking-[0.1em] text-neutral-950 shadow-sm backdrop-blur-sm transition active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 motion-reduce:transition-none"
          @click="select"
        >
          {{ $t('commerce.product.chooseOptions') }}
        </NuxtLinkLocale>
        <span
          v-else
          data-card-action
          class="flex h-11 w-full items-center justify-center bg-neutral-200/95 px-4 text-xs font-semibold tracking-[0.1em] text-neutral-500"
        >
          {{ $t('commerce.product.soldOut') }}
        </span>
      </div>
    </div>

    <NuxtLinkLocale :to="productUrl" class="mt-3 block focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2" @click="select">
      <p class="text-sm font-semibold leading-snug">{{ product.title }}</p>
      <div class="mt-1 flex items-center gap-2">
        <span class="text-sm text-neutral-500">{{ format(product.price, product.currency) }}</span>
        <span
          v-if="product.originalPrice && product.originalPrice > product.price"
          class="text-sm text-neutral-400 line-through"
        >
          {{ format(product.originalPrice, product.currency) }}
        </span>
      </div>
    </NuxtLinkLocale>
  </article>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'
import type { AnalyticsListContext } from '~~/composables/useAnalyticsList'

const props = defineProps<{ product: ProductCard; containImage?: boolean; analyticsList?: AnalyticsListContext; analyticsIndex?: number }>()
const analyticsElement = ref<HTMLElement | null>(null)
const { select } = useAnalyticsList({ element: analyticsElement, product: () => props.product, list: () => props.analyticsList, index: () => props.analyticsIndex ?? 0 })
const { format } = useCurrency()
const cartStore = useCartStore()
const productUrl = computed(() => `/product/${props.product.slug}`)
const hoverImageReady = ref(false)

function prepareHoverImage() {
  if (!props.product.hoverImage || hoverImageReady.value) return
  if (typeof window.matchMedia === 'function' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  hoverImageReady.value = true
}

function quickAdd() {
  const option = props.product.quickAdd
  if (!option || !props.product.available) return

  cartStore.addItem({
    id: option.skuId,
    productId: props.product.id,
    skuId: option.skuId,
    title: props.product.title,
    quantity: 1,
    price: props.product.price,
    image: props.product.image,
    variant: option.variant,
    currency: props.product.currency,
    originalPrice: props.product.originalPrice,
    maxQuantity: option.maxQuantity,
  })
}
</script>
