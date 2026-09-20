<template>
  <GuestOrderLookup
    v-if="lookup.ready.value"
    :initial-order-number="orderNumber"
    :automatic-input="lookup.automaticInput.value"
    :order="lookup.order.value"
    :pending="lookup.pending.value"
    :error-code="lookup.errorCode.value"
    @lookup="lookup.submit"
    @clear="lookup.clear"
    @manual="lookup.manual"
    @refresh="lookup.refresh"
  />
  <OrderDetailSkeleton v-else />
</template>

<script setup lang="ts">
const route = useRoute()
const { t } = useI18n()
const orderNumber = computed(() => {
  const value = route.query.orderNumber ?? route.query.order
  return String((Array.isArray(value) ? value[0] : value) ?? '').slice(0, 64)
})
const lookup = useGuestOrderPage(orderNumber)
useSeoMeta({ title: () => t('commerce.order.trackOrder'), description: () => t('commerce.guestLookup.description'), robots: 'noindex,nofollow', referrer: 'no-referrer' })
</script>
