<template>
  <div :aria-busy="busy" class="space-y-6">
    <p v-if="!result.orders.length" role="status" class="rounded border border-neutral-200 px-6 py-12 text-center text-neutral-500">{{ $t(busy ? 'account.portal.loading' : 'account.portal.noOrders') }}</p>
    <ol v-else class="divide-y divide-neutral-200 border-y border-neutral-200">
      <li v-for="order in result.orders" :key="order.id" class="grid gap-5 py-6 sm:grid-cols-[1fr_auto]">
        <div class="space-y-3">
          <div class="flex flex-wrap items-baseline gap-x-4 gap-y-2"><h2 class="font-semibold">{{ $t('account.portal.order') }} {{ order.number }}</h2><time :datetime="order.createdAt" class="text-sm text-neutral-500">{{ date(order.createdAt) }}</time></div>
          <div class="flex gap-3">
            <NuxtImg v-for="line in order.lines.filter(item => item.image).slice(0, 3)" :key="line.id" :src="line.image" :alt="line.title" width="64" height="64" class="h-16 w-16 rounded bg-neutral-100 object-cover" />
            <p class="self-center text-sm text-neutral-600">{{ order.lines.map(line => `${line.title} × ${line.quantity}`).join(', ') }}</p>
          </div>
          <dl class="flex flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-600"><div><dt class="inline">{{ $t('account.portal.payment') }}: </dt><dd class="inline">{{ status(order.paymentStatus) }}</dd></div><div><dt class="inline">{{ $t('account.portal.shipping') }}: </dt><dd class="inline">{{ status(order.fulfillmentStatus) }}</dd></div></dl>
        </div>
        <div class="flex items-center justify-between gap-5 sm:flex-col sm:items-end sm:justify-center"><p class="font-semibold tabular-nums">{{ money(order.total, order.currency) }}</p><UButton external :to="localePath('/account/orders') + '/' + encodeURIComponent(order.id)" color="neutral" variant="outline">{{ $t('account.portal.details') }}</UButton></div>
      </li>
    </ol>
    <div v-if="result.pageInfo.hasNextPage" class="text-center"><UButton data-test="more-orders" color="neutral" variant="outline" :loading="busy" :disabled="busy" @click="() => { if (!busy) $emit('more') }">{{ $t('account.portal.more') }}</UButton></div>
  </div>
</template>

<script setup lang="ts">
import type { CustomerOrderPage } from '~~/types/customer-order'
defineProps<{ result: CustomerOrderPage; busy?: boolean }>()
defineEmits<{ more: [] }>()
const localePath = useLocalePath()
const { locale, t, te } = useI18n()
function money(value: number, currency: string) { return new Intl.NumberFormat(locale.value, { style: 'currency', currency }).format(value) }
function date(value: string) { const parsed = new Date(value); return Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(parsed) : t('account.profile.dateUnavailable') }
function status(value: string) { const key = `account.portal.shopifyStatus_${value.toLowerCase()}`; return te(key) ? t(key) : value.toLowerCase().replaceAll('_', ' ') }
</script>
