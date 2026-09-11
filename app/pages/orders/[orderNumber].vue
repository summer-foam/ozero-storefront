<template>
  <GuestOrderLookup :initial-order-number="orderNumber" :order="lookup.order.value" :pending="lookup.pending.value" :error-code="lookup.errorCode.value" @lookup="lookup.lookup" @clear="lookup.clear" />
</template>

<script setup lang="ts">
const route = useRoute()
const { t } = useI18n()
const orderNumber = computed(() => String(route.params.orderNumber ?? '').slice(0, 64))
const lookup = useGuestOrderLookup()
watch(() => route.fullPath, lookup.clear)
onBeforeUnmount(lookup.clear)
useSeoMeta({ title: () => t('commerce.order.trackOrder'), description: () => t('commerce.guestLookup.description'), robots: 'noindex,nofollow', referrer: 'no-referrer' })
</script>
