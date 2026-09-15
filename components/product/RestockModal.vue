<template>
  <UModal
    :open="open"
    :title="$t('commerce.restock.modalTitle')"
    :description="$t('commerce.restock.modalDescription')"
    :dismissible="!busy"
    :close="!busy"
    :ui="{ content: 'sm:max-w-md', footer: 'justify-end' }"
    @update:open="value => { if (!value && !busy) emit('close') }"
  >
    <template #body>
      <div v-if="candidate" class="space-y-4">
        <div class="border border-neutral-200 bg-neutral-50 p-4">
          <p class="font-semibold text-neutral-950">{{ candidate.title }}</p>
          <p class="mt-1 text-sm text-neutral-600">{{ candidate.variantTitle }}</p>
        </div>
        <p class="text-sm leading-6 text-neutral-600">{{ $t('commerce.restock.onceInNinetyDays') }}</p>
        <p v-if="error" role="alert" class="text-sm text-red-700">{{ error }}</p>
        <div v-if="confirmed" data-test="restock-confirmed" role="status" class="flex gap-3 border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          <UIcon name="i-lucide-circle-check" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{{ $t('commerce.restock.confirmed') }}</p>
        </div>
        <div v-else-if="status" data-test="restock-existing-status" role="status" class="border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p>{{ $t('commerce.restock.existingStatus', { status: $t(`commerce.restock.status.${status}`) }) }}</p>
        </div>
      </div>
    </template>
    <template #footer>
      <UButton data-test="close-restock" color="neutral" variant="outline" :disabled="busy" @click="emit('close')">
        {{ $t(confirmed ? 'commerce.restock.done' : 'commerce.restock.cancel') }}
      </UButton>
      <UButton v-if="status" data-test="manage-restock" :to="localePath('/account/restock')" color="neutral" variant="outline" :disabled="busy">
        {{ $t('commerce.restock.manage') }}
      </UButton>
      <UButton v-if="status && cancellable.has(status)" data-test="cancel-current-restock" color="neutral" :loading="busy" :disabled="busy" @click="emit('cancel')">
        {{ $t('commerce.restock.cancelReminder') }}
      </UButton>
      <UButton v-if="!status || renewable.has(status)" data-test="confirm-restock" color="neutral" :loading="busy" :disabled="busy || !candidate" @click="emit('confirm')">
        {{ $t('commerce.restock.confirm') }}
      </UButton>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { RestockCandidate } from '~~/composables/useRestock'
import type { RestockStatus } from '~~/types/restock'

defineProps<{
  open: boolean
  candidate: RestockCandidate | null
  busy?: boolean
  error?: string
  confirmed?: boolean
  status?: RestockStatus | null
}>()
const emit = defineEmits<{ close: []; confirm: []; cancel: [] }>()
const localePath = useLocalePath()
const cancellable = new Set<RestockStatus>(['waiting', 'queued', 'failed', 'uncertain', 'unavailable'])
const renewable = new Set<RestockStatus>(['cancelled', 'notified', 'expired'])
</script>
