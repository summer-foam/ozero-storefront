<template>
  <div class="space-y-5">
    <div v-if="!reviews.length" class="border border-neutral-200 p-8 text-center">
      <h3 class="font-medium">{{ $t('account.reviews.empty') }}</h3>
      <p class="mt-2 text-sm text-neutral-600">{{ $t('account.reviews.emptyDescription') }}</p>
    </div>
    <article v-for="review in reviews" :key="review.id" class="space-y-3 border border-neutral-200 p-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <h3 class="text-sm font-semibold">{{ review.productTitle || $t('account.reviews.productFallback') }}</h3>
        <span class="bg-neutral-100 px-2 py-1 text-xs">{{ $t(`account.reviews.${review.status}`) }}</span>
      </div>
      <p class="tracking-widest" :aria-label="$t('account.reviews.stars', { count: review.rating })">{{ '★'.repeat(review.rating) }}{{ '☆'.repeat(5 - review.rating) }}</p>
      <p v-if="review.title" class="font-medium">{{ review.title }}</p>
      <p class="whitespace-pre-wrap break-words text-sm leading-relaxed text-neutral-700">{{ review.body }}</p>
      <p v-if="date(review.createdAt)" class="text-xs text-neutral-500">{{ date(review.createdAt) }}</p>
    </article>
    <UButton v-if="hasMore" color="neutral" variant="outline" :loading="busy" @click="$emit('load-more')">{{ $t('account.extras.loadMore') }}</UButton>
  </div>
</template>

<script setup lang="ts">
import type { CustomerReview } from '~~/types/customer-review'
defineProps<{ reviews: CustomerReview[]; hasMore?: boolean; busy?: boolean }>()
defineEmits<{ 'load-more': [] }>()
const { d } = useI18n()
function date(value: string) { const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? '' : d(parsed, 'short') }
</script>
