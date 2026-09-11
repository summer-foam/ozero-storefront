<template>
  <section class="border border-neutral-200 p-5">
    <h2 class="text-base font-semibold text-neutral-950">{{ $t('commerce.cart.promoCode') }}</h2>

    <form class="mt-4 flex gap-2" @submit.prevent="applyCode">
      <UInput
        :model-value="couponCode"
        class="min-w-0 flex-1"
        :placeholder="$t('commerce.cart.promo.enterCode')"
        :aria-label="$t('commerce.cart.promo.label')"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? errorId : undefined"
        :disabled="unavailable"
        @update:model-value="updateCode"
      />
      <UButton
        type="submit"
        color="neutral"
        :loading="loading"
        :disabled="unavailable"
      >
        {{ $t('commerce.cart.promo.apply') }}
      </UButton>
    </form>

    <ul v-if="discountCodes.length" class="mt-3 space-y-2 text-sm">
      <li
        v-for="discountCode in discountCodes"
        :key="discountCode.code"
        class="flex items-center justify-between gap-3"
        :class="discountCode.applicable ? 'text-green-700' : 'text-amber-700'"
      >
        <span>
          {{ $t(discountCode.applicable ? 'commerce.cart.promo.applied' : 'commerce.cart.promo.notApplicable', { code: discountCode.code }) }}
        </span>
        <UButton
          type="button"
          color="neutral"
          variant="outline"
          size="xs"
          :aria-label="$t('commerce.cart.promo.remove', { code: discountCode.code })"
          :disabled="unavailable"
          @click="removeCode(discountCode.code)"
        >
          {{ $t('commerce.cart.promo.remove', { code: discountCode.code }) }}
        </UButton>
      </li>
    </ul>
    <p
      v-if="error"
      :id="errorId"
      role="alert"
      aria-live="polite"
      class="mt-3 text-sm text-red-600"
    >
      {{ error }}
    </p>
  </section>
</template>

<script setup lang="ts">
import type { CartDiscountCode } from '~~/types/cart'

const props = defineProps<{
  couponCode: string
  discountCodes: CartDiscountCode[]
  error: string
  loading: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:coupon-code': [value: string]
  apply: []
  remove: [code: string]
}>()

const errorId = useId()
const unavailable = computed(() => props.loading || props.disabled)

function updateCode(value: string | number) {
  if (unavailable.value) return
  emit('update:coupon-code', String(value))
}

function applyCode() {
  if (unavailable.value) return
  emit('apply')
}

function removeCode(code: string) {
  if (unavailable.value) return
  emit('remove', code)
}
</script>
