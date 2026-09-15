<template>
  <div v-if="message" class="border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-center text-sm" role="status" aria-live="polite">
    <p>{{ message }}</p>
    <p v-for="warning in cart.warnings" :key="`${warning.code}:${warning.target ?? ''}`">{{ warning.message }}</p>
    <UButton v-if="cart.syncError && !cart.marketBusy && !cart.checkoutPending" class="mt-2" size="sm" variant="outline" @click="retry">
      {{ t('commerce.market.retry') }}
    </UButton>
  </div>
</template>

<script setup lang="ts">
const cart = useCartStore()
const { t } = useI18n()
const message = computed(() => {
  if (cart.marketBusy) return t('commerce.market.syncing')
  if (cart.syncError) return t('commerce.market.syncFailed')
  if (cart.marketChanged || cart.warnings.length) return t('commerce.market.changed')
  return ''
})
async function retry() { await cart.ensureCurrentMarket() }
</script>
