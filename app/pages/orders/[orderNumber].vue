<template>
  <section class="container py-8 sm:py-10">
    <div class="mb-6 flex flex-col gap-4 border-b border-neutral-200 pb-6">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Order lookup</p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
          Order details
        </h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
          Review shipment items, payment details and available next steps for your OZERO order.
        </p>
      </div>
      <UButton to="/account/orders" variant="ghost" color="neutral" icon="i-lucide-arrow-left" class="w-fit">
        Back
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
        <UButton to="/contact#contact-form" variant="outline" color="neutral">Contact support</UButton>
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
  </section>
</template>

<script setup lang="ts">
const route = useRoute()
const orderNumber = computed(() => String(route.params.orderNumber ?? ''))
const email = computed(() => String(route.query.email ?? ''))

useSeoMeta({
  title: () => orderNumber.value ? `Order ${orderNumber.value}` : 'Order details',
  description: 'Review OZERO order details and available order actions.',
  robots: 'noindex,nofollow',
})

const detail = useOrderDetail({
  orderNumber: orderNumber.value,
  email: email.value || undefined,
  context: 'standalone',
})

await detail.load()

function confirmReceipt() {
  if (!window.confirm('Confirm that you have received this order?')) return
  void detail.confirmReceipt()
}
</script>
