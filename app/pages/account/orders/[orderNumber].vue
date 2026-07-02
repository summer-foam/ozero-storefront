<template>
  <AccountLayout
    title="Order details"
    :description="orderNumber ? `Order ${orderNumber}` : 'Review your order details.'"
  >
    <div class="mb-6">
      <UButton to="/account/orders" variant="ghost" color="neutral" icon="i-lucide-arrow-left">
        Back to orders
      </UButton>
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Order unavailable"
      description="We could not load this order right now. Please try again."
    />

    <AccountOrderDetail v-else-if="order" :order="order" />

    <EmptyState
      v-else
      icon="i-lucide-loader"
      title="Loading order"
      description="Your order details are being prepared."
      class="border border-neutral-200"
    />
  </AccountLayout>
</template>

<script setup lang="ts">
const route = useRoute()
const account = useAccount()
const authStore = useAuthStore()
const orderNumber = String(route.params.orderNumber ?? '')

useSeoMeta({
  title: orderNumber ? `Order ${orderNumber}` : 'Order Details',
  description: 'Review your OZERO order details.',
  robots: 'noindex,nofollow',
})

await account.ensureAccountSession()

const { data: order, error } = await useAsyncData(
  () => `account-order-${orderNumber}`,
  () => account.loadOrderDetail(orderNumber, {
    email: authStore.currentUser?.email || undefined,
  }),
)
</script>
