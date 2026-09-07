<template>
  <section class="border border-neutral-200 p-5">
    <h2 class="text-base font-semibold text-neutral-950">{{ $t('commerce.cart.promoCode') }}</h2>

    <form class="mt-4 flex gap-2" @submit.prevent="emit('apply')">
      <UInput
        :model-value="couponCode"
        class="min-w-0 flex-1"
        :placeholder="$t('copy.enterCode_14a0od2')"
        :disabled="!!appliedCoupon"
        @update:model-value="emit('update:coupon-code', String($event))"
      />
      <UButton
        v-if="!appliedCoupon"
        type="submit"
        color="neutral"
        :loading="loading"
      >
        {{ $t('copy.apply_1k6e5zv') }}
      </UButton>
      <UButton
        v-else
        type="button"
        color="neutral"
        variant="outline"
        @click="emit('remove')"
      >
        {{ $t('copy.remove_9c35st') }}
      </UButton>
    </form>

    <p v-if="appliedCoupon" class="mt-3 text-sm text-green-700">
      {{ appliedCoupon.message ?? `${appliedCoupon.code} applied.` }}
    </p>
    <p v-else-if="error" class="mt-3 text-sm text-red-600">{{ error }}</p>
  </section>
</template>

<script setup lang="ts">
import type { CouponValidationResult } from '~~/services/api/cart'

defineProps<{
  couponCode: string
  appliedCoupon: CouponValidationResult | null
  error: string
  loading: boolean
}>()

const emit = defineEmits<{
  'update:coupon-code': [value: string]
  apply: []
  remove: []
}>()
</script>
