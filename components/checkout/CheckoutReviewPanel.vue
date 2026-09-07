<template>
  <section class="border border-neutral-200 bg-white p-6">
    <h2 class="text-2xl font-semibold text-neutral-950">{{ $t('commerce.checkout.review') }}</h2>
    <div class="mt-5 divide-y divide-neutral-200 border-y border-neutral-200">
      <div class="grid gap-2 py-4 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
        <h3 class="font-semibold text-neutral-950">{{ $t('commerce.checkout.contact') }}</h3>
        <p class="text-neutral-700">{{ contact.email }}</p>
        <button class="text-sm underline" type="button" @click="emit('edit', 'contact')">{{ $t('commerce.checkout.edit') }}</button>
      </div>
      <div class="grid gap-2 py-4 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
        <h3 class="font-semibold text-neutral-950">{{ $t('commerce.checkout.shipping') }}</h3>
        <p class="text-neutral-700">
          {{ address.firstName }} {{ address.lastName }},
          {{ address.address1 }}{{ address.address2 ? `, ${address.address2}` : '' }},
          {{ address.city }}, {{ address.state }} {{ address.zipCode }}
        </p>
        <button class="text-sm underline" type="button" @click="emit('edit', 'shipping')">{{ $t('commerce.checkout.edit') }}</button>
      </div>
      <div v-if="provider" class="grid gap-2 py-4 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
        <h3 class="font-semibold text-neutral-950">{{ $t('commerce.checkout.payment') }}</h3>
        <p class="text-neutral-700">{{ provider === 'paypal' ? 'PayPal' : 'Stripe' }}</p>
        <button class="text-sm underline" type="button" @click="emit('edit', 'payment')">{{ $t('commerce.checkout.edit') }}</button>
      </div>
    </div>
    <p v-if="showMockNotice" class="mt-4 text-sm leading-6 text-neutral-600">
      {{ $t('copy.taxIsMockedAtUsd000In_1d95pl0') }}
    </p>
  </section>
</template>

<script setup lang="ts">
import type { CheckoutAddress, CheckoutContact, CheckoutPaymentProvider, CheckoutStep } from '~~/types/checkout'

withDefaults(defineProps<{
  contact: CheckoutContact
  address: CheckoutAddress
  provider: CheckoutPaymentProvider | null
  showMockNotice?: boolean
}>(), {
  showMockNotice: true,
})

const emit = defineEmits<{
  edit: [step: CheckoutStep]
}>()
</script>
