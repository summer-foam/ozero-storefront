<template>
  <div>
    <p v-if="purchase.addError" :id="errorId" role="alert" class="mb-3 text-sm text-red-700">
      {{ $t(purchase.addError) }}
    </p>
    <button
      type="button"
      class="flex h-12 w-full items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] transition-opacity"
      :class="purchase.isActionable
        ? 'bg-neutral-900 text-white hover:opacity-80'
        : 'cursor-not-allowed bg-[#E2E2E2] text-neutral-500'"
      :disabled="!purchase.isActionable"
      :aria-busy="purchase.isSubmitting"
      :aria-describedby="purchase.addError ? errorId : undefined"
      @click="purchase.submit()"
    >
      <UIcon v-if="purchase.isSubmitting" name="i-lucide-loader-circle" class="size-4 animate-spin" aria-hidden="true" />
      {{ purchase.isSubmitting
        ? $t('commerce.product.adding')
        : purchase.isNotifyMode && purchase.isActionable
          ? $t('commerce.restock.notifyMe')
          : purchase.addLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { ProductPurchaseKey } from '~~/composables/useProductPurchase'

const purchase = inject(ProductPurchaseKey)!
const errorId = useId()
</script>
