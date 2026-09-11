<template>
  <section aria-labelledby="customer-request-history" class="space-y-5">
    <h2 id="customer-request-history" class="text-lg font-semibold">{{ $t('account.portal.requestHistory') }}</h2>
    <p v-if="!requests.length" class="text-sm text-neutral-500">{{ $t('account.portal.noRequests') }}</p>
    <ol v-else class="divide-y divide-neutral-200">
      <li v-for="request in requests" :key="request.id" class="space-y-3 py-5 first:pt-0">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 class="font-medium">{{ $t(`account.portal.action_${request.action}`) }}</h3>
          <span class="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium" :class="request.status === 'uncertain' ? 'text-amber-800' : 'text-neutral-700'">{{ $t(`account.portal.status_${request.status}`) }}</span>
        </div>
        <p v-if="request.payload.reason" class="text-sm text-neutral-600">{{ request.payload.reason }}</p>
        <p v-if="request.message" class="text-sm text-neutral-600">{{ request.message }}</p>
        <dl class="flex flex-wrap gap-x-6 gap-y-2 text-xs text-neutral-500">
          <div><dt class="inline">{{ $t('account.portal.placed') }}: </dt><dd class="inline"><time :datetime="request.createdAt">{{ date(request.createdAt) }}</time></dd></div>
          <div><dt class="inline">{{ $t('account.portal.updated') }}: </dt><dd class="inline"><time :datetime="request.updatedAt">{{ date(request.updatedAt) }}</time></dd></div>
        </dl>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import type { OrderRequest } from '~~/types/customer-order'
defineProps<{ requests: OrderRequest[] }>()
const { locale, t } = useI18n()
function date(value: string) {
  const parsed = new Date(value)
  return Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed) : t('account.profile.dateUnavailable')
}
</script>
