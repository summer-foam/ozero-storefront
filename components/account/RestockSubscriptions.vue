<template>
  <div>
    <p v-if="loading" role="status" class="text-sm text-neutral-600">{{ $t('commerce.restock.loading') }}</p>
    <div v-else-if="error" role="alert" class="space-y-3 border border-red-200 p-4">
      <p class="text-sm text-red-700">{{ error }}</p>
      <UButton data-test="retry-restock" color="neutral" variant="outline" :disabled="busy" @click="$emit('retry')">
        {{ $t('commerce.restock.retry') }}
      </UButton>
    </div>
    <div v-else-if="subscriptions.length" class="grid gap-4">
      <article v-for="item in subscriptions" :key="item.id" class="flex flex-col gap-4 border border-neutral-200 p-4 sm:flex-row sm:items-center">
        <NuxtLinkLocale :to="item.productUrl" class="flex min-w-0 flex-1 gap-4">
          <NuxtImg v-if="item.image" :src="item.image" :alt="item.title" class="size-20 shrink-0 bg-neutral-100 object-cover" />
          <div class="min-w-0">
            <h2 class="font-semibold text-neutral-950">{{ item.title }}</h2>
            <p class="mt-1 text-sm text-neutral-600">{{ item.variantTitle }}</p>
            <p class="mt-2 text-xs text-neutral-500">
              {{ $t(`commerce.restock.status.${item.status}`) }} · {{ $t('commerce.restock.expires', { date: formatDate(item.expiresAt) }) }}
            </p>
          </div>
        </NuxtLinkLocale>
        <UButton
          v-if="canCancel(item.status)"
          data-test="cancel-restock"
          color="neutral"
          variant="outline"
          :disabled="busy"
          @click="$emit('cancel', item.id)"
        >
          {{ $t('commerce.restock.cancelReminder') }}
        </UButton>
      </article>
    </div>
    <div v-else data-test="restock-empty" class="border border-neutral-200 p-8 text-center">
      <UIcon name="i-lucide-bell-off" class="mx-auto size-6 text-neutral-400" aria-hidden="true" />
      <p class="mt-3 font-semibold text-neutral-950">{{ $t('commerce.restock.emptyTitle') }}</p>
      <p class="mt-2 text-sm text-neutral-600">{{ $t('commerce.restock.emptyDescription') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { RestockStatus, RestockSubscription } from '~~/types/restock'

defineProps<{ subscriptions: RestockSubscription[]; loading?: boolean; busy?: boolean; error?: string }>()
defineEmits<{ cancel: [id: string]; retry: [] }>()
const { locale } = useI18n()
const cancellable = new Set<RestockStatus>(['waiting', 'queued', 'failed', 'uncertain', 'unavailable'])
const canCancel = (status: RestockStatus) => cancellable.has(status)
const formatDate = (value: number) => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(value))
</script>
