<template>
  <section class="border border-neutral-200 bg-white p-6">
    <h2 class="text-2xl font-semibold text-neutral-950">Shipping</h2>

    <div class="mt-5 grid gap-4">
      <label class="block text-sm font-medium text-neutral-950" for="checkout-shipping-country">
        Location
        <select
          id="checkout-shipping-country"
          v-model="address.country"
          class="mt-2 h-12 w-full border border-neutral-950 bg-white px-4 text-base outline-none focus:border-brand"
        >
          <option value="United States">United States</option>
        </select>
      </label>

      <div class="grid gap-4 sm:grid-cols-2">
        <label class="block text-sm font-medium text-neutral-950" for="checkout-shipping-first-name">
          First name
          <input id="checkout-shipping-first-name" v-model="address.firstName" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
          <span v-if="errors.firstName" class="mt-1 block text-sm text-red-600">{{ errors.firstName }}</span>
        </label>
        <label class="block text-sm font-medium text-neutral-950" for="checkout-shipping-last-name">
          Last name
          <input id="checkout-shipping-last-name" v-model="address.lastName" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
          <span v-if="errors.lastName" class="mt-1 block text-sm text-red-600">{{ errors.lastName }}</span>
        </label>
      </div>

      <label class="block text-sm font-medium text-neutral-950" for="checkout-shipping-phone">
        Phone number
        <input id="checkout-shipping-phone" v-model="address.phone" autocomplete="tel" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
        <span v-if="errors.phone" class="mt-1 block text-sm text-red-600">{{ errors.phone }}</span>
        <span class="mt-1 block text-sm text-neutral-500">This will only be used for delivery related issues.</span>
      </label>

      <label class="block text-sm font-medium text-neutral-950" for="checkout-shipping-address-1">
        Address
        <input
          id="checkout-shipping-address-1"
          v-model="address.address1"
          autocomplete="address-line1"
          class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand"
          placeholder="Street address"
        >
        <span v-if="errors.address1" class="mt-1 block text-sm text-red-600">{{ errors.address1 }}</span>
      </label>

      <label class="block text-sm font-medium text-neutral-950" for="checkout-shipping-address-2">
        Apartment, suite, or delivery note
        <input
          id="checkout-shipping-address-2"
          v-model="address.address2"
          autocomplete="address-line2"
          class="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-brand"
          placeholder="Optional"
        >
      </label>

      <div class="grid gap-4 sm:grid-cols-3">
        <label class="block text-sm font-medium text-neutral-950" for="checkout-shipping-city">
          City
          <input id="checkout-shipping-city" v-model="address.city" autocomplete="address-level2" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
          <span v-if="errors.city" class="mt-1 block text-sm text-red-600">{{ errors.city }}</span>
        </label>
        <label class="block text-sm font-medium text-neutral-950" for="checkout-shipping-state">
          State
          <select id="checkout-shipping-state" v-model="address.state" autocomplete="address-level1" class="mt-2 h-12 w-full border border-neutral-950 bg-white px-4 outline-none focus:border-brand">
            <option value="">Select...</option>
            <option v-for="state in US_STATES" :key="state.value" :value="state.value">
              {{ state.label }}
            </option>
          </select>
          <span v-if="errors.state" class="mt-1 block text-sm text-red-600">{{ errors.state }}</span>
        </label>
        <label class="block text-sm font-medium text-neutral-950" for="checkout-shipping-zip-code">
          ZIP code
          <input id="checkout-shipping-zip-code" v-model="address.zipCode" autocomplete="postal-code" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
          <span v-if="errors.zipCode" class="mt-1 block text-sm text-red-600">{{ errors.zipCode }}</span>
        </label>
      </div>
    </div>

    <fieldset class="mt-6 border border-neutral-200 p-5">
      <legend class="px-1 text-sm font-semibold uppercase tracking-[0.08em] text-neutral-950">Shipping method</legend>
      <label
        v-for="method in methods"
        :key="method.id"
        :for="`checkout-shipping-method-${method.id}`"
        class="mt-4 flex cursor-pointer items-start gap-3"
      >
        <input
          :id="`checkout-shipping-method-${method.id}`"
          type="radio"
          class="mt-1 size-4 accent-[var(--color-brand)]"
          :value="method.id"
          :checked="selectedMethodId === method.id"
          @change="emit('select-method', method.id)"
        >
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-semibold uppercase tracking-[0.08em] text-neutral-950">
            {{ method.label }} {{ method.price > 0 ? `(${format(method.price, 'USD')})` : '(FREE)' }}
          </span>
          <span class="mt-1 block text-sm text-neutral-600">{{ method.description }}</span>
        </span>
      </label>
    </fieldset>
  </section>
</template>

<script setup lang="ts">
import type { CheckoutAddress, CheckoutShippingMethod } from '~~/types/checkout'
import type { CheckoutFieldErrors } from '~~/utils/checkout'
import { US_STATES } from '~~/utils/checkout'

const { format } = useCurrency()
const address = defineModel<CheckoutAddress>('address', { required: true })

defineProps<{
  errors: CheckoutFieldErrors<keyof CheckoutAddress>
  methods: CheckoutShippingMethod[]
  selectedMethodId: string
}>()

const emit = defineEmits<{
  'select-method': [id: string]
}>()
</script>
