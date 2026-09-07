<template>
  <div class="md:sticky md:top-16">
    <!-- Title / price / rating: desktop only — mobile shows these above the gallery -->
    <div class="hidden md:block">
      <h1 class="text-2xl font-bold leading-tight md:text-3xl">{{ product.title }}</h1>
      <div class="mt-3 flex items-center gap-3">
        <span class="text-xl font-semibold tabular-nums">{{ purchase.priceLabel }}</span>
        <template v-if="purchase.hasDiscount">
          <span class="text-base font-normal text-neutral-400 line-through tabular-nums">{{ purchase.originalPriceLabel }}</span>
          <span class="rounded-sm bg-[#FDE8E8] px-1.5 py-0.5 text-xs font-semibold text-[#D32F2F] tabular-nums">{{ purchase.discountLabel }}</span>
        </template>
        <span v-if="product.rating" class="text-xs text-neutral-500">
          <span class="text-[#FFA300]">★</span> {{ product.rating.average }} · {{ product.rating.count }} {{ $t('copy.reviews_18usiqe') }}
        </span>
      </div>
    </div>

    <div class="space-y-5 md:mt-6">
      <p v-if="purchase.skuLabel" class="text-xs uppercase tracking-[0.08em] text-neutral-500">
        SKU: {{ purchase.skuLabel }}
      </p>
      <ColorSelector v-if="product.colors.length" v-model="purchase.selectedColor" :colors="product.colors" :unavailable="purchase.unavailableColors" />

      <!-- Sold-out-online notice for the current colour/size selection -->
      <div
        v-if="purchase.soldOutOnline"
        class="flex items-center gap-2 rounded-sm bg-[#FDE8E8] px-4 py-3 text-sm font-semibold text-[#D32F2F]"
      >
        <UIcon name="i-lucide-circle-alert" class="size-5 shrink-0" />
        <span>{{ $t('commerce.product.soldOutOnline') }}</span>
      </div>

      <SizeSelector v-if="product.sizes.length" v-model="purchase.selectedSize" :sizes="product.sizes" :unavailable="purchase.unavailableSizes" @open-size-guide="onOpenSizeGuide" />
      <div>
        <p class="mb-2 text-xs uppercase tracking-[0.1em] text-neutral-500">{{ $t('commerce.product.quantity') }}</p>
        <QuantityStepper v-model="purchase.quantity" :max="purchase.maxQuantity" />
      </div>
    </div>

    <!-- Desktop Add-to-Bag — mobile uses the page's fixed bottom bar -->
    <button
      type="button"
      class="mt-6 hidden h-12 w-full items-center justify-center text-xs font-semibold uppercase tracking-[0.12em] transition-opacity md:flex"
      :class="purchase.isActionable
        ? 'bg-neutral-900 text-white hover:opacity-80'
        : 'cursor-not-allowed bg-[#E2E2E2] text-neutral-500'"
      :disabled="!purchase.isActionable"
      @click="purchase.submit()"
    >{{ purchase.addLabel }}</button>

    <ProductDetailsList :features="product.features" />
  </div>
</template>

<script setup lang="ts">
import type { ProductDetail } from '~~/types/product'
import { ProductPurchaseKey } from '~~/composables/useProductPurchase'

defineProps<{ product: ProductDetail }>()

const purchase = inject(ProductPurchaseKey)!

function onOpenSizeGuide() {
  // TODO(phase2): hook up size guide modal
}
</script>
