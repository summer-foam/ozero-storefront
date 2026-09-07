<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-neutral-600">
        {{ result.totalCount }} {{ $t('copy.order_vyf79z') }}{{ result.totalCount === 1 ? '' : 's' }}
      </p>
    </div>

    <div v-if="result.orders.length" class="divide-y divide-neutral-200 border border-neutral-200 bg-white">
      <NuxtLinkLocale
        v-for="order in result.orders"
        :key="order.orderNumber"
        :to="`/orders/${order.orderNumber}`"
        class="grid gap-4 p-4 transition-colors hover:bg-neutral-50 lg:grid-cols-[1fr_10rem_8rem_8rem_auto] lg:items-center"
      >
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-neutral-950">{{ $t('copy.order_6wrg3b') }} {{ order.orderNumber }}</p>
          <p class="mt-1 text-sm text-neutral-500">{{ formatDate(order.createdAt) }}</p>
        </div>
        <p class="text-sm text-neutral-600">{{ order.status || statusLabel(order.statusCode) }}</p>
        <p class="text-sm text-neutral-600">{{ order.totalQuantity }} {{ $t('copy.item_186edwm') }}{{ order.totalQuantity === 1 ? '' : 's' }}</p>
        <p class="text-sm font-semibold text-neutral-950">{{ format(order.total, order.currency) }}</p>
        <UIcon name="i-lucide-chevron-right" class="hidden size-4 text-neutral-400 lg:block" />
      </NuxtLinkLocale>
    </div>

    <EmptyState
      v-else
      icon="i-lucide-package-open"
      :title="$t('copy.noOrdersYet_awvvwt')"
      description="Orders you place with this account will appear here."
      class="border border-neutral-200"
    >
      <template #action>
        <UButton color="neutral" :to="localePath('/')">{{ $t('common.actions.continueShopping') }}</UButton>
      </template>
    </EmptyState>
  </div>
</template>

<script setup lang="ts">
import type { OrderListResult } from '~~/types/order'
const localePath = useLocalePath()

defineProps<{
  result: OrderListResult
}>()

const { format } = useCurrency()
const { d, t } = useI18n()

function formatDate(value: string) {
  if (!value) return t('account.profile.dateUnavailable')
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return d(date, 'short')
}

function statusLabel(statusCode: number) {
  if (!statusCode) return t('account.profile.processing')
  return t('account.profile.statusCode', { code: statusCode })
}
</script>
