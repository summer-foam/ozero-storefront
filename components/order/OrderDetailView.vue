<template>
  <div class="space-y-5">
    <section class="border border-neutral-200 bg-white p-5 sm:p-6">
      <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('commerce.checkout.orderDetails') }}</p>
          <h2 class="mt-2 text-2xl font-semibold text-neutral-950">{{ $t('commerce.order.order') }} {{ order.orderNumber }}</h2>
          <div class="mt-3 flex flex-wrap items-center gap-3 text-sm text-neutral-600">
            <UBadge color="neutral" variant="soft">{{ order.status || statusLabel }}</UBadge>
            <span v-if="order.paymentType">{{ order.paymentType }}</span>
            <span v-if="order.shippingMethod">{{ order.shippingMethod }}</span>
          </div>
        </div>

        <div class="flex flex-col gap-3 sm:flex-row lg:justify-end">
          <UButton
            v-if="order.actions.canContinuePayment"
            color="neutral"
            icon="i-lucide-credit-card"
            :loading="actionLoading === 'continue-payment'"
            @click="$emit('continuePayment')"
          >
            {{ $t('commerce.order.continuePayment') }}
          </UButton>
          <UButton
            v-if="order.actions.canConfirmReceipt"
            variant="outline"
            color="neutral"
            icon="i-lucide-package-check"
            :loading="actionLoading === 'confirm-receipt'"
            @click="$emit('confirmReceipt')"
          >
            {{ $t('commerce.order.confirmReceipt') }}
          </UButton>
          <UButton
            v-if="order.actions.canRequestAfterSales"
            variant="outline"
            color="neutral"
            icon="i-lucide-life-buoy"
            :to="afterSalesTo"
          >
            {{ $t('copy.afterSalesSupport_xl6xsr') }}
          </UButton>
        </div>
      </div>
    </section>

    <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <section class="border border-neutral-200 bg-white p-5 sm:p-6">
        <div class="flex items-center justify-between gap-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('commerce.checkout.items') }}</p>
            <h3 class="mt-2 text-xl font-semibold text-neutral-950">{{ $t('copy.shipmentItems_vwhpf7') }}</h3>
          </div>
          <span class="text-sm text-neutral-500">{{ itemCount }} {{ $t('copy.item_186edwm') }}{{ itemCount === 1 ? '' : 's' }}</span>
        </div>

        <OrderLineItems :items="order.items" class="mt-5" />
      </section>

      <aside class="space-y-5">
        <OrderTotalsSummary :order="order" />

        <section class="border border-neutral-200 bg-white p-5 sm:p-6">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('commerce.checkout.shippingAddress') }}</p>
          <h3 class="mt-2 text-lg font-semibold text-neutral-950">{{ $t('copy.deliveryDetails_1r98aiv') }}</h3>
          <address class="mt-4 not-italic text-sm leading-7 text-neutral-600">
            <template v-if="shippingLines.length">
              <span v-for="line in shippingLines" :key="line" class="block">{{ line }}</span>
            </template>
            <span v-else>{{ $t('copy.shippingAddressUnavailable_11zajut') }}</span>
          </address>
          <p v-if="order.shippingAddress.phone" class="mt-3 text-sm text-neutral-600">
            {{ order.shippingAddress.phone }}
          </p>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { OrderDetail } from '~~/types/order'

const props = defineProps<{
  order: OrderDetail
  actionLoading?: 'continue-payment' | 'confirm-receipt' | ''
  afterSalesTo: RouteLocationRaw
}>()

defineEmits<{
  continuePayment: []
  confirmReceipt: []
}>()

const statusLabel = computed(() => {
  if (props.order.statusKind === 'pending_payment') return 'Pending payment'
  if (props.order.statusKind === 'processing') return 'Processing'
  if (props.order.statusKind === 'delivered') return 'Awaiting receipt'
  if (props.order.statusKind === 'completed') return 'Completed'
  if (props.order.statusKind === 'cancelled') return 'Closed'
  return 'Order status unavailable'
})

const itemCount = computed(() => props.order.items.reduce((sum, item) => sum + item.quantity, 0))
const shippingLines = computed(() => {
  const address = props.order.shippingAddress
  return [
    `${address.firstName} ${address.lastName}`.trim(),
    address.address1,
    address.address2,
    [address.city, address.state, address.zipCode].filter(Boolean).join(', '),
    address.country,
  ].filter(Boolean)
})
</script>
