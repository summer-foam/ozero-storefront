<template>
  <div class="md:sticky md:top-20">
    <!-- Title / price / rating: desktop only — mobile shows these above the gallery -->
    <div class="hidden md:block">
      <h1 class="text-2xl font-bold leading-tight md:text-3xl">{{ product.title }}</h1>
      <div class="mt-3 flex items-center gap-3">
        <span class="text-lg">{{ purchase.priceLabel }}</span>
        <span v-if="product.rating" class="text-xs text-neutral-500">
          <span class="text-[#FFA300]">★</span> {{ product.rating.average }} · {{ product.rating.count }} reviews
        </span>
      </div>
    </div>

    <div class="space-y-5 md:mt-6">
      <ColorSelector v-if="product.colors.length" v-model="purchase.selectedColor" :colors="product.colors" />
      <SizeSelector v-if="product.sizes.length" v-model="purchase.selectedSize" :sizes="product.sizes" @open-size-guide="onOpenSizeGuide" />
      <div>
        <p class="mb-2 text-xs uppercase tracking-[0.1em] text-neutral-500">Quantity</p>
        <QuantityStepper v-model="purchase.quantity" />
      </div>
    </div>

    <!-- Desktop Add-to-Bag — mobile uses the page's fixed bottom bar -->
    <button
      type="button"
      class="mt-6 hidden h-12 w-full items-center justify-center text-xs font-semibold uppercase tracking-[0.12em] transition-opacity md:flex"
      :class="purchase.canAdd
        ? 'bg-neutral-900 text-white hover:opacity-80'
        : 'cursor-not-allowed bg-[#E2E2E2] text-neutral-500'"
      :disabled="!purchase.canAdd"
      @click="purchase.addToBag"
    >{{ purchase.addLabel }}</button>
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
