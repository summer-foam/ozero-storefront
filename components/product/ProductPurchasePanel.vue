<template>
  <div class="product-purchase-panel">
    <ProductSummary class="mb-7 hidden min-[901px]:block" :product="product" :rating="rating ?? product.rating" />
    <div class="space-y-6">
      <ColorSelector v-if="product.colors.length" id="pdp-color-options" v-model="purchase.selectedColor" :colors="product.colors" :unavailable="purchase.unavailableColors" />
      <p v-if="purchase.soldOutOnline" class="flex items-center gap-2 text-sm text-neutral-600" role="status">
        <UIcon name="i-lucide-circle-alert" class="size-4 shrink-0" />
        {{ $t('commerce.product.soldOutOnline') }}
      </p>
      <SizeSelector v-if="product.sizes.length" id="pdp-size-options" v-model="purchase.selectedSize" appearance="pdp" :sizes="product.sizes" :unavailable="purchase.unavailableSizes" />
      <div class="flex items-center justify-between">
        <p class="text-sm">{{ $t('commerce.product.quantity') }}</p>
        <QuantityStepper v-model="purchase.quantity" :max="purchase.maxQuantity" />
      </div>
    </div>
    <div id="pdp-purchase-action" class="mt-6"><ProductPurchaseAction /></div>
    <ProductDetailsList :features="[]" :saved="saved" :save-busy="saveBusy" :save-disabled="saveDisabled" :save-error="saveError" @save="$emit('save')" @retry-save="$emit('retry-save')" />
    <ProductInformation :product="product" />
  </div>
</template>

<script setup lang="ts">
import type { ProductDetail, ProductRating } from '~~/types/product'
import { ProductPurchaseKey } from '~~/composables/useProductPurchase'
defineProps<{ product: ProductDetail; rating?: ProductRating; saved?: boolean; saveBusy?: boolean; saveDisabled?: boolean; saveError?: string }>()
defineEmits<{ save: []; 'retry-save': [] }>()
const purchase = inject(ProductPurchaseKey)!
</script>
