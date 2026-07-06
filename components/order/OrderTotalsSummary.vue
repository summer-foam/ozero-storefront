<template>
  <section class="border border-neutral-200 bg-neutral-50 p-5 sm:p-6">
    <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Order summary</p>
    <dl class="mt-5 space-y-3 text-sm">
      <div class="flex justify-between gap-4">
        <dt class="text-neutral-600">Subtotal</dt>
        <dd class="font-medium text-neutral-950">{{ formatPrice(order.totals.subtotal, order.currency) }}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-neutral-600">Discount</dt>
        <dd class="font-medium text-neutral-950">{{ formatPrice(order.totals.discount, order.currency) }}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-neutral-600">Shipping</dt>
        <dd class="font-medium text-neutral-950">{{ formatPrice(order.totals.shipping, order.currency) }}</dd>
      </div>
      <div v-if="order.totals.paymentFee" class="flex justify-between gap-4">
        <dt class="text-neutral-600">Payment fee</dt>
        <dd class="font-medium text-neutral-950">{{ formatPrice(order.totals.paymentFee, order.currency) }}</dd>
      </div>
      <div class="flex justify-between gap-4 border-t border-neutral-200 pt-4 text-base">
        <dt class="font-semibold text-neutral-950">Total</dt>
        <dd class="font-semibold text-neutral-950">{{ formatPrice(order.totals.total, order.currency) }}</dd>
      </div>
    </dl>
  </section>
</template>

<script setup lang="ts">
import type { OrderDetail } from '~~/types/order'

defineProps<{
  order: OrderDetail
}>()
</script>
