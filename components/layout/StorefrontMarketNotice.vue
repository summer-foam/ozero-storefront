<template>
  <div v-if="message" class="border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm" role="status" aria-live="polite" :aria-busy="cart.marketBusy">
    <p>{{ message }}</p>
    <p v-for="warning in cart.warnings" :key="`${warning.code}:${warning.target ?? ''}`">{{ warning.message }}</p>
    <UButton v-if="(cart.syncError || !cart.marketReady) && !cart.marketBusy && !cart.checkoutPending" class="mt-2" size="sm" color="neutral" variant="outline" @click="emit('retry')">
      {{ t('commerce.market.retry') }}
    </UButton>
  </div>
</template>

<script setup lang="ts">
const emit = defineEmits<{ retry: [] }>()
const cart = useCartStore()
const { t } = useI18n()
const message = computed(() => {
  if (cart.marketBusy) return t('commerce.market.syncing')
  if (cart.syncError) return t('commerce.market.syncFailed')
  if (!cart.marketReady && !cart.checkoutPending) return t('commerce.market.needsConfirmation')
  if (cart.marketChanged || cart.warnings.length) return t('commerce.market.changed')
  return ''
})
</script>
