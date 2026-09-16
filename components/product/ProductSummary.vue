<script setup lang="ts">
import type { ProductDetail, ProductRating } from '~~/types/product'
import { ProductPurchaseKey } from '~~/composables/useProductPurchase'
defineProps<{ product: ProductDetail; rating?: ProductRating }>()
const purchase = inject(ProductPurchaseKey)!
</script>

<template>
  <div class="product-summary">
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0">
        <h1 class="text-xl font-normal leading-[1.3] min-[901px]:text-[21px]">{{ product.title }}</h1>
        <p v-if="product.subtitle" class="mt-1.5 text-sm leading-6 text-neutral-500">{{ product.subtitle }}</p>
      </div>
      <div class="shrink-0 text-right text-sm leading-7 tabular-nums">
        <p>{{ purchase.priceLabel }}</p>
        <p v-if="purchase.hasDiscount" class="text-neutral-500 line-through">{{ purchase.originalPriceLabel }}</p>
      </div>
    </div>
    <a v-if="rating?.count" href="#product-reviews" class="mt-3 inline-flex items-center gap-2 text-xs underline-offset-4 hover:underline">
      <span aria-hidden="true" class="tracking-[2px]">{{ '★'.repeat(Math.max(0, Math.min(5, Math.round(rating.average) || 0))) }}{{ '☆'.repeat(5 - Math.max(0, Math.min(5, Math.round(rating.average) || 0))) }}</span>
      <span>{{ rating.average.toFixed(1) }} ({{ rating.count }})</span>
      <span class="sr-only">{{ $t('copy.reviews_18usiqe') }}</span>
    </a>
  </div>
</template>
