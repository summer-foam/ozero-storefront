<template>
  <section class="border border-neutral-200 bg-white p-6">
    <h2 class="text-2xl font-semibold text-neutral-950">{{ $t('commerce.checkout.contact') }}</h2>
    <label for="checkout-email" class="mt-5 block text-sm font-medium text-neutral-950">
      {{ $t('copy.emailAddressForOrderNotification_1bcd8jo') }}
      <input
        id="checkout-email"
        v-model="contact.email"
        type="email"
        autocomplete="email"
        class="mt-2 h-12 w-full border border-neutral-950 bg-white px-4 text-base outline-none focus:border-brand"
        :aria-invalid="Boolean(errors.email)"
        @keydown="handleEmailKeydown"
      >
    </label>
    <p v-if="errors.email" class="mt-2 text-sm text-red-600">{{ errors.email }}</p>
    <p v-if="emailSuggestion" class="mt-2 text-sm text-neutral-600">
      {{ $t('copy.pressTabToUse_1m1io0z') }} {{ emailSuggestion }}
    </p>

    <label for="checkout-marketing" class="mt-4 flex items-start gap-3 text-sm text-neutral-800">
      <input
        id="checkout-marketing"
        v-model="contact.acceptsMarketing"
        type="checkbox"
        class="mt-0.5 size-4 border border-neutral-500 accent-[var(--color-brand)]"
      >
      <span>{{ $t('copy.signMeUpForOzeroEmailsSeeOur_1uq8o2o') }}</span>
    </label>
  </section>
</template>

<script setup lang="ts">
import type { CheckoutContact } from '~~/types/checkout'
import type { CheckoutFieldErrors } from '~~/utils/checkout'

const contact = defineModel<CheckoutContact>('contact', { required: true })

defineProps<{
  errors: CheckoutFieldErrors<keyof CheckoutContact>
}>()

const email = computed({
  get: () => contact.value.email,
  set: value => {
    contact.value.email = value
  },
})
const {
  suggestion: emailSuggestion,
  handleKeydown: handleEmailKeydown,
} = useEmailDomainCompletion(email)
</script>
