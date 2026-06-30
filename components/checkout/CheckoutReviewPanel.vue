<template>
  <section class="border border-neutral-200 bg-white p-6">
    <h2 class="text-2xl font-semibold text-neutral-950">Review</h2>
    <div class="mt-5 divide-y divide-neutral-200 border-y border-neutral-200">
      <div class="grid gap-2 py-4 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
        <h3 class="font-semibold text-neutral-950">Contact</h3>
        <p class="text-neutral-700">{{ contact.email }}</p>
        <button class="text-sm underline" type="button" @click="emit('edit', 'contact')">Edit</button>
      </div>
      <div class="grid gap-2 py-4 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
        <h3 class="font-semibold text-neutral-950">Shipping</h3>
        <p class="text-neutral-700">
          {{ address.firstName }} {{ address.lastName }},
          {{ address.address1 }}{{ address.address2 ? `, ${address.address2}` : '' }},
          {{ address.city }}, {{ address.state }} {{ address.zipCode }}
        </p>
        <button class="text-sm underline" type="button" @click="emit('edit', 'shipping')">Edit</button>
      </div>
      <div class="grid gap-2 py-4 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
        <h3 class="font-semibold text-neutral-950">Payment</h3>
        <p class="text-neutral-700">{{ provider === 'paypal' ? 'PayPal' : 'Stripe' }}</p>
        <button class="text-sm underline" type="button" @click="emit('edit', 'payment')">Edit</button>
      </div>
    </div>
    <p class="mt-4 text-sm leading-6 text-neutral-600">
      Tax is mocked at USD 0.00 in this phase and will be recalculated when the live gateway and backend checkout endpoints are connected.
    </p>
  </section>
</template>

<script setup lang="ts">
import type { CheckoutAddress, CheckoutContact, CheckoutPaymentProvider, CheckoutStep } from '~~/types/checkout'

defineProps<{
  contact: CheckoutContact
  address: CheckoutAddress
  provider: CheckoutPaymentProvider | null
}>()

const emit = defineEmits<{
  edit: [step: CheckoutStep]
}>()
</script>
