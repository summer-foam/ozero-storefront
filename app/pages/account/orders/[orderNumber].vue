<template>
  <AccountLayout
    title="Order details"
    description="Review shipment items, payment details and available order actions."
  >
    <div class="mb-5">
      <UButton
        to="/account/orders"
        variant="ghost"
        color="neutral"
        icon="i-lucide-arrow-left"
      >
        Back to orders
      </UButton>
    </div>

    <OrderDetailSkeleton v-if="detail.pending.value" />

    <ErrorState
      v-else-if="detail.error.value"
      code="Order unavailable"
      title="We could not load this order"
      :description="detail.error.value"
    >
      <template #actions>
        <UButton color="neutral" @click="detail.refresh">Try again</UButton>
        <UButton to="/account/orders" variant="outline" color="neutral">Back to orders</UButton>
      </template>
    </ErrorState>

    <OrderDetailView
      v-else-if="detail.order.value"
      :order="detail.order.value"
      :action-loading="detail.actionLoading.value"
      :after-sales-to="detail.afterSalesTo.value"
      @continue-payment="detail.continuePayment"
      @confirm-receipt="confirmReceipt"
    />
  </AccountLayout>
</template>

<script setup lang="ts">
const route = useRoute()
const account = useAccount()
const authStore = useAuthStore()
const orderNumber = computed(() => String(route.params.orderNumber ?? ''))

useSeoMeta({
  title: () => orderNumber.value ? `Order ${orderNumber.value}` : 'Order details',
  description: 'Review your OZERO order details, shipment items and order actions.',
  robots: 'noindex,nofollow',
})

await account.ensureAccountSession()

const detail = useOrderDetail({
  orderNumber: orderNumber.value,
  email: authStore.currentUser?.email || undefined,
  context: 'account',
})

await detail.load()

function confirmReceipt() {
  if (!window.confirm('Confirm that you have received this order?')) return
  void detail.confirmReceipt()
}
</script>
