<template>
  <div>
    <p v-if="purchase.addError" :id="errorId" role="alert" class="mb-3 text-sm text-red-700">
      {{ $t(purchase.addError) }}
    </p>
    <button
      type="button"
      class="flex h-11 w-full items-center justify-center gap-2 rounded-[2px] text-sm transition-opacity"
      :class="purchase.isActionable || needsSelection
        ? 'bg-[#333] text-white hover:opacity-80'
        : 'cursor-not-allowed bg-[#E2E2E2] text-neutral-500'"
      :disabled="!purchase.isActionable && !needsSelection"
      :aria-busy="purchase.isSubmitting"
      :aria-describedby="purchase.addError ? errorId : undefined"
      @click="activate"
    >
      <UIcon v-if="purchase.isSubmitting" name="i-lucide-loader-circle" class="size-4 animate-spin" aria-hidden="true" />
      {{ purchase.isSubmitting
        ? $t('commerce.product.adding')
        : purchase.isNotifyMode && purchase.isActionable
          ? $t('commerce.restock.notifyMe')
          : needsColorSelection ? $t('commerce.pdp.selectColor')
            : needsSizeSelection ? $t('commerce.pdp.selectSize')
              : purchase.isNotifyMode ? $t('commerce.product.soldOutOnline') : $t('commerce.pdp.addToBag') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { ProductPurchaseKey } from '~~/composables/useProductPurchase'

const purchase = inject(ProductPurchaseKey)!
const errorId = useId()
const needsColorSelection = computed(() => purchase.needsColor && !purchase.selectedColor && !purchase.isSubmitting)
const needsSizeSelection = computed(() => !needsColorSelection.value && purchase.needsSize && !purchase.selectedSize && !purchase.isSubmitting)
const needsSelection = computed(() => needsColorSelection.value || needsSizeSelection.value)
function activate() {
  if (!needsSelection.value) return purchase.submit()
  const target = document.getElementById(needsColorSelection.value ? 'pdp-color-options' : 'pdp-size-options')
  target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' })
  target?.querySelector<HTMLButtonElement>('button[aria-pressed]')?.focus({ preventScroll: true })
}
</script>
