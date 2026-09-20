<template>
  <article class="space-y-6 border border-neutral-200 bg-white p-5 sm:p-6">
    <header class="border-b border-neutral-200 pb-5">
      <h2 class="text-xl font-semibold">{{ $t('commerce.order.orderNumber') }} {{ order.number }}</h2>
      <time :datetime="order.createdAt" class="mt-2 block text-sm text-neutral-600">{{ date(order.createdAt) }}</time>
      <p v-if="order.cancelledAt" class="mt-3 font-medium">{{ $t('commerce.guestLookup.status.cancelled') }}</p>
      <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div><dt class="text-neutral-500">{{ $t('commerce.guestLookup.paymentStatus') }}</dt><dd class="mt-1 font-medium">{{ status(order.paymentStatus) }}</dd></div>
        <div><dt class="text-neutral-500">{{ $t('commerce.guestLookup.fulfillmentStatus') }}</dt><dd class="mt-1 font-medium">{{ status(order.fulfillmentStatus) }}</dd></div>
      </dl>
    </header>
    <section>
      <h3 class="font-semibold">{{ $t('commerce.guestLookup.items') }}</h3>
      <ul class="divide-y divide-neutral-100">
        <li v-for="item in order.items" :key="item.id" class="flex gap-4 py-4">
          <NuxtImg v-if="item.image" :src="item.image" :alt="item.title" width="72" height="88" class="h-22 w-18 object-cover" />
          <div class="min-w-0 flex-1 text-sm">
            <p class="font-medium">{{ item.title }}</p><p class="mt-1 text-neutral-600">{{ item.variant }}</p>
            <p class="mt-2">{{ $t('commerce.guestLookup.quantity', { count: item.currentQuantity }) }}</p>
            <p v-if="item.quantity !== item.currentQuantity" class="text-xs text-neutral-500">{{ $t('commerce.guestLookup.originalQuantity', { count: item.quantity }) }}</p>
          </div>
          <div class="text-right text-sm"><p>{{ money(item.unitPrice) }}</p><p class="mt-1 text-xs text-neutral-500">{{ $t('commerce.guestLookup.unitPrice') }}</p></div>
        </li>
      </ul>
    </section>
    <section class="border-t border-neutral-200 pt-5">
      <h3 class="font-semibold">{{ $t('commerce.guestLookup.totals') }}</h3>
      <dl class="mt-3 space-y-2 text-sm">
        <div v-for="key in totalKeys" :key="key" class="flex justify-between gap-4" :class="key === 'total' ? 'border-t border-neutral-200 pt-3 font-semibold' : ''">
          <dt>{{ $t(`commerce.guestLookup.${key}`) }}</dt><dd>{{ money(order.totals[key]) }}</dd>
        </div>
      </dl>
      <p class="mt-3 text-xs text-neutral-500">{{ $t(order.taxesIncluded ? 'commerce.guestLookup.taxIncluded' : 'commerce.guestLookup.taxAdded') }}</p>
    </section>
    <section class="border-t border-neutral-200 pt-5">
      <h3 class="font-semibold">{{ $t('commerce.guestLookup.shipments') }}</h3>
      <p v-if="!order.shipments.length" class="mt-3 text-sm text-neutral-600">{{ $t('commerce.guestLookup.noShipments') }}</p>
      <div v-for="(shipment, index) in order.shipments" :key="shipment.id" class="mt-4 border border-neutral-200 p-4 text-sm">
        <p class="font-medium">{{ $t('commerce.guestLookup.parcel', { number: index + 1 }) }} · {{ status(shipment.status) }}</p>
        <p v-if="shipment.estimatedDeliveryAt" class="mt-2">{{ $t('commerce.guestLookup.estimatedDelivery') }} {{ date(shipment.estimatedDeliveryAt) }}</p>
        <ul v-if="shipment.tracking.length" class="mt-3 space-y-2">
          <li v-for="(tracking, trackingIndex) in shipment.tracking" :key="trackingIndex" class="break-all">
            <span v-if="tracking.company">{{ tracking.company }} · </span>
            <a v-if="tracking.url" :href="tracking.url" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" class="underline underline-offset-4">{{ tracking.number || $t('commerce.guestLookup.trackShipment') }}</a>
            <span v-else>{{ tracking.number || $t('commerce.guestLookup.trackingPending') }}</span>
            <ShipmentTimeline v-if="tracking.timeline" :timeline="tracking.timeline" />
          </li>
        </ul>
        <p v-else class="mt-2 text-neutral-600">{{ $t('commerce.guestLookup.trackingPending') }}</p>
      </div>
    </section>
  </article>
</template>

<script setup lang="ts">
import ShipmentTimeline from './ShipmentTimeline.vue'
import type { GuestOrder } from '~~/types/guest-order'
const props = defineProps<{ order: GuestOrder }>()
const { t, te, locale } = useI18n()
const totalKeys = ['subtotal', 'discount', 'shipping', 'tax', 'total'] as const
const money = (value: string) => new Intl.NumberFormat(locale.value, { style: 'currency', currency: props.order.currency }).format(Number(value))
const date = (value: string) => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value))
const status = (value: string) => { const key = `commerce.guestLookup.status.${value}`; return t(te(key) ? key : 'commerce.guestLookup.status.unknown') }
</script>
