<template>
  <AccountLayout
    title="Orders"
    description="Track order status, totals and shipment details from your OZERO account."
  >
    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Orders unavailable"
      description="We could not load your order history right now. Please try again."
    />

    <AccountOrders v-else-if="orders" :result="orders" />

    <EmptyState
      v-else
      icon="i-lucide-loader"
      title="Loading orders"
      description="Your order history is being prepared."
      class="border border-neutral-200"
    />
  </AccountLayout>
</template>

<script setup lang="ts">
const account = useAccount()

useSeoMeta({
  title: 'My Orders',
  description: 'Track and review your OZERO orders.',
  robots: 'noindex,nofollow',
})

await account.ensureAccountSession()

const { data: orders, error } = await useAsyncData('account-orders', () => account.loadOrders())
</script>
