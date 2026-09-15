<template>
  <form class="space-y-4" @submit.prevent="submit">
    <fieldset :disabled="busy || locked" class="space-y-4 disabled:opacity-60">
      <div>
        <label for="review-product" class="block text-sm font-medium"><span id="review-product-label" class="mb-2 block">{{ $t('account.reviews.product') }}</span>
        <select id="review-product" v-model="draft.lineItemId" aria-labelledby="review-product-label" name="product" required class="w-full border border-neutral-300 bg-white px-3 py-3 text-sm">
          <option value="">{{ $t('account.reviews.chooseProduct') }}</option>
          <option v-for="product in products" :key="product.lineItemId" :value="product.lineItemId">{{ product.title }}{{ product.variantTitle ? ` — ${product.variantTitle}` : '' }}</option>
        </select>
        </label>
      </div>
      <div>
        <label for="review-rating" class="block text-sm font-medium"><span id="review-rating-label" class="mb-2 block">{{ $t('account.reviews.rating') }}</span>
        <select id="review-rating" v-model.number="draft.rating" aria-labelledby="review-rating-label" name="rating" required class="w-full border border-neutral-300 bg-white px-3 py-3 text-sm">
          <option v-for="rating in [5, 4, 3, 2, 1]" :key="rating" :value="rating">{{ $t('account.reviews.stars', { count: rating }) }}</option>
        </select>
        </label>
      </div>
      <div>
        <label for="review-title" class="block text-sm font-medium"><span class="mb-2 block">{{ $t('account.reviews.reviewTitle') }}</span>
        <input id="review-title" v-model="draft.title" name="title" maxlength="120" class="w-full border border-neutral-300 px-3 py-3 text-sm">
        </label>
      </div>
      <div>
        <label for="review-body" class="block text-sm font-medium"><span class="mb-2 block">{{ $t('account.reviews.body') }}</span>
        <textarea id="review-body" v-model="draft.body" name="body" required maxlength="5000" rows="5" class="w-full border border-neutral-300 px-3 py-3 text-sm" />
        </label>
      </div>
      <p v-if="invalid" role="alert" class="text-sm text-red-700">{{ $t('account.reviews.required') }}</p>
      <button type="submit" :disabled="busy || locked" class="min-h-11 bg-neutral-950 px-6 py-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50">{{ $t('account.reviews.submit') }}</button>
    </fieldset>
    <p class="text-xs leading-relaxed text-neutral-500">{{ $t('account.reviews.purchaseNote') }}</p>
  </form>
</template>

<script setup lang="ts">
import type { CustomerReviewEligibleProduct, CustomerReviewRating, CustomerReviewSubmissionInput } from '~~/types/customer-review'
type ReviewDraft = Pick<CustomerReviewSubmissionInput, 'lineItemId' | 'rating' | 'title' | 'body'>
const props = defineProps<{ products: CustomerReviewEligibleProduct[]; busy?: boolean; locked?: boolean; initial?: ReviewDraft | null }>()
const emit = defineEmits<{ submit: [draft: ReviewDraft] }>()
const draft = reactive<ReviewDraft>({ lineItemId: '', rating: 5, title: '', body: '', ...props.initial })
const invalid = ref(false)
function submit() {
  if (props.busy || props.locked) return
  invalid.value = !props.products.some(product => product.lineItemId === draft.lineItemId) || !draft.body.trim()
    || draft.body.length > 5000 || draft.title.length > 120 || ![1, 2, 3, 4, 5].includes(draft.rating)
  if (invalid.value) return
  emit('submit', { lineItemId: draft.lineItemId, rating: draft.rating as CustomerReviewRating, title: draft.title.trim(), body: draft.body.trim() })
}
</script>
