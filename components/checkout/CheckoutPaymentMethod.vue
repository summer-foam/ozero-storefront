<template>
  <section class="border border-neutral-200 bg-white p-6">
    <h2 class="text-2xl font-semibold text-neutral-950">Payment</h2>
    <p class="mt-2 text-sm text-neutral-600">
      Choose a payment method. Stripe and PayPal SDKs are installed and this phase creates mock sessions until gateway credentials are ready.
    </p>

    <div class="mt-5 grid gap-3">
      <button
        type="button"
        class="flex items-center justify-between border p-4 text-left transition-colors"
        :class="provider === 'stripe' ? 'border-brand' : 'border-neutral-300 hover:border-neutral-950'"
        @click="emit('select', 'stripe')"
      >
        <span>
          <span class="block text-sm font-semibold text-neutral-950">Credit card with Stripe</span>
          <span class="mt-1 block text-sm text-neutral-600">{{ stripeReady ? 'Publishable key configured' : 'Mock-ready until Stripe key is configured' }}</span>
        </span>
        <UIcon name="i-lucide-credit-card" class="size-5 text-neutral-600" />
      </button>

      <button
        type="button"
        class="flex items-center justify-between border p-4 text-left transition-colors"
        :class="provider === 'paypal' ? 'border-brand' : 'border-neutral-300 hover:border-neutral-950'"
        @click="emit('select', 'paypal')"
      >
        <span>
          <span class="block text-sm font-semibold text-neutral-950">PayPal</span>
          <span class="mt-1 block text-sm text-neutral-600">{{ paypalReady ? 'Client ID configured' : 'Mock-ready until PayPal client ID is configured' }}</span>
        </span>
        <span class="text-sm font-semibold text-[#0070ba]">PayPal</span>
      </button>
    </div>

    <p v-if="error" class="mt-3 text-sm text-red-600">{{ error }}</p>
  </section>
</template>

<script setup lang="ts">
import type { CheckoutPaymentProvider } from '~~/types/checkout'

defineProps<{
  provider: CheckoutPaymentProvider | null
  stripeReady: boolean
  paypalReady: boolean
  error?: string
}>()

const emit = defineEmits<{
  select: [provider: CheckoutPaymentProvider]
}>()
</script>
