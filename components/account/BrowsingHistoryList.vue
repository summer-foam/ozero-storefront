<template>
  <div class="space-y-6">
    <div v-if="items.length" class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-neutral-600">{{ $t('account.history.count', { count: items.length }) }}</p>
      <UButton data-test="clear-history" color="neutral" variant="outline" :disabled="busy" @click="requestClear">{{ $t('account.history.clear') }}</UButton>
    </div>
    <div v-if="confirmClear && items.length" class="flex flex-wrap items-center gap-3 border border-neutral-200 p-4" role="group" :aria-label="$t('account.history.clearConfirm')">
      <p class="w-full text-sm">{{ $t('account.history.clearConfirm') }}</p>
      <UButton data-test="confirm-clear-history" color="neutral" :disabled="busy" @click="clear">{{ $t('account.history.clear') }}</UButton>
      <UButton color="neutral" variant="ghost" :disabled="busy" @click="cancelClear">{{ $t('account.auth.cancel') }}</UButton>
    </div>
    <div v-if="items.length" class="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      <article v-for="item in visibleItems" :key="item.productId" class="flex flex-col gap-3">
        <ProductCard v-if="item.product" :product="item.product" />
        <div v-else class="flex min-h-48 flex-1 items-center justify-center bg-neutral-100 p-5 text-sm text-neutral-600">{{ $t('account.history.unavailable') }}</div>
        <p class="mt-auto text-xs text-neutral-500">{{ formatDate(item.visitedAt) }}</p>
        <UButton data-test="remove-history" color="neutral" variant="outline" size="sm" :disabled="busy" @click="$emit('remove', item.productId)">{{ $t('account.history.remove') }}</UButton>
      </article>
    </div>
    <UButton v-if="visibleItems.length < items.length" color="neutral" variant="outline" @click="showMore">{{ $t('account.extras.loadMore') }}</UButton>
    <div v-if="!items.length" data-test="history-empty" class="border border-neutral-200 px-6 py-16 text-center">
      <UIcon name="i-lucide-history" class="mb-4 size-8 text-neutral-400" />
      <h2 class="font-medium">{{ $t('account.history.empty') }}</h2>
      <p class="mt-2 text-sm text-neutral-600">{{ $t('account.history.emptyDescription') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BrowsingHistoryItem } from '~~/types/browsing-history'
const props = defineProps<{ items: BrowsingHistoryItem[]; busy?: boolean }>()
const emit = defineEmits<{ remove: [productId: string]; clear: [] }>()
const { d } = useI18n()
const confirmClear = ref(false)
const visibleCount = ref(12)
const visibleItems = computed(() => props.items.slice(0, visibleCount.value))
const formatDate = (timestamp: number) => d(new Date(timestamp), 'short')
function clear() { confirmClear.value = false; emit('clear') }
function requestClear() { confirmClear.value = true }
function cancelClear() { confirmClear.value = false }
function showMore() { visibleCount.value += 12 }
</script>
