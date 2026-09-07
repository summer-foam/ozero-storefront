<template>
  <section class="container py-8 sm:py-10">
    <div class="mb-6 flex flex-col gap-4 border-b border-neutral-200 pb-6">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">{{ $t('commerce.order.orderLookup') }}</p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
          {{ $t('commerce.checkout.orderDetails') }}
        </h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
          {{ $t('copy.reviewShipmentItemsPaymentDetailsAndAvailableNext_85x3i4') }}
        </p>
      </div>
      <UButton :to="localePath('/account/orders')" variant="ghost" color="neutral" icon="i-lucide-arrow-left" class="w-fit">
        {{ $t('common.actions.back') }}
      </UButton>
    </div>

    <OrderDetailSkeleton v-if="detail.pending.value" />

    <ErrorState
      v-else-if="detail.error.value"
      code="Order unavailable"
      :title="$t('copy.weCouldNotLoadThisOrder_6s7hmx')"
      :description="detail.error.value"
    >
      <template #actions>
        <UButton color="neutral" @click="detail.refresh">{{ $t('common.actions.retry') }}</UButton>
        <UButton :to="localePath('/contact#contact-form')" variant="outline" color="neutral">{{ $t('copy.contactSupport_1ms7gdo') }}</UButton>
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
const localePath = useLocalePath()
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
