<template>
  <div class="space-y-8">
    <div class="grid gap-4 md:grid-cols-3">
      <section class="border border-neutral-200 bg-white p-5">
        <p class="text-sm text-neutral-500">{{ $t('copy.orderNumber_qwk9g0') }}</p>
        <p class="mt-2 break-all text-lg font-semibold text-neutral-950">{{ order.orderNumber }}</p>
      </section>
      <section class="border border-neutral-200 bg-white p-5">
        <p class="text-sm text-neutral-500">{{ $t('copy.status_3pd73') }}</p>
        <p class="mt-2 text-lg font-semibold text-neutral-950">{{ order.status || statusLabel(order.statusCode) }}</p>
      </section>
      <section class="border border-neutral-200 bg-white p-5">
        <p class="text-sm text-neutral-500">{{ $t('copy.total_1c0as9p') }}</p>
        <p class="mt-2 text-lg font-semibold text-neutral-950">{{ format(order.totals.total, order.currency) }}</p>
      </section>
    </div>

    <section class="space-y-4">
      <h2 class="text-lg font-semibold text-neutral-950">{{ $t('copy.items_1q7l7hr') }}</h2>
      <div class="divide-y divide-neutral-200 border border-neutral-200 bg-white">
        <div
          v-for="item in order.items"
          :key="item.id"
          class="grid gap-4 p-4 sm:grid-cols-[5rem_1fr_auto] sm:items-center"
        >
          <div class="aspect-square overflow-hidden bg-neutral-100">
            <NuxtImg
              v-if="item.image"
              :src="item.image"
              :alt="item.title"
              class="h-full w-full object-cover"
            />
          </div>
          <div class="min-w-0">
            <p class="truncate text-sm font-semibold text-neutral-950">{{ item.title || 'Product' }}</p>
            <p v-if="item.variant" class="mt-1 text-sm text-neutral-500">{{ item.variant }}</p>
            <p class="mt-1 text-sm text-neutral-500">{{ $t('copy.qty_mb7w6r') }} {{ item.quantity }}</p>
          </div>
          <p class="text-sm font-semibold text-neutral-950">{{ format(item.lineTotal, item.currency) }}</p>
        </div>
      </div>
    </section>

    <div class="grid gap-6 lg:grid-cols-[1fr_24rem]">
      <section class="border border-neutral-200 bg-white p-5">
        <h2 class="text-lg font-semibold text-neutral-950">{{ $t('copy.shippingAddress_16xl72f') }}</h2>
        <address class="mt-4 space-y-1 text-sm not-italic text-neutral-600">
          <p class="font-medium text-neutral-950">
            {{ order.shippingAddress.firstName }} {{ order.shippingAddress.lastName }}
          </p>
          <p>{{ order.shippingAddress.address1 }}</p>
          <p v-if="order.shippingAddress.address2">{{ order.shippingAddress.address2 }}</p>
          <p>
            {{ [order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.zipCode].filter(Boolean).join(', ') }}
          </p>
          <p>{{ order.shippingAddress.country }}</p>
          <p v-if="order.shippingAddress.phone">{{ order.shippingAddress.phone }}</p>
        </address>
      </section>

      <section class="border border-neutral-200 bg-white p-5">
        <h2 class="text-lg font-semibold text-neutral-950">{{ $t('copy.summary_i4c62b') }}</h2>
        <dl class="mt-4 space-y-3 text-sm">
          <div class="flex justify-between gap-4">
            <dt class="text-neutral-500">{{ $t('copy.subtotal_1mnez65') }}</dt>
            <dd class="font-medium text-neutral-950">{{ format(order.totals.subtotal, order.currency) }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-neutral-500">{{ $t('copy.discount_1eyczge') }}</dt>
            <dd class="font-medium text-neutral-950">-{{ format(order.totals.discount, order.currency) }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-neutral-500">{{ $t('common.footer.shipping') }}</dt>
            <dd class="font-medium text-neutral-950">{{ format(order.totals.shipping, order.currency) }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-neutral-500">{{ $t('copy.paymentFee_123uz8x') }}</dt>
            <dd class="font-medium text-neutral-950">{{ format(order.totals.paymentFee, order.currency) }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-t border-neutral-200 pt-3 text-base">
            <dt class="font-semibold text-neutral-950">{{ $t('copy.total_1c0as9p') }}</dt>
            <dd class="font-semibold text-neutral-950">{{ format(order.totals.total, order.currency) }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { OrderDetail } from '~~/types/order'

defineProps<{
  order: OrderDetail
}>()

const { format } = useCurrency()

function statusLabel(statusCode: number) {
  if (!statusCode) return 'Processing'
  return `Status ${statusCode}`
}
</script>
