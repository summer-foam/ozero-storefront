<template>
  <section class="border border-neutral-200 bg-white p-6">
    <h2 class="text-2xl font-semibold text-neutral-950">{{ $t('commerce.checkout.shipping') }}</h2>

    <div class="mt-5 grid gap-4">
      <label for="shipping-country" class="block text-sm font-medium text-neutral-950">
        {{ $t('copy.location_pghiva') }}
        <select
          id="shipping-country"
          v-model="address.country"
          class="mt-2 h-12 w-full border border-neutral-950 bg-white px-4 text-base outline-none focus:border-brand"
        >
          <option value="United States">{{ $t('copy.unitedStates_7tkm24') }}</option>
        </select>
      </label>

      <div class="grid gap-4 sm:grid-cols-2">
        <label for="shipping-first-name" class="block text-sm font-medium text-neutral-950">
          {{ $t('copy.firstName_16fb7ko') }}
          <input id="shipping-first-name" v-model="address.firstName" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
          <span v-if="errors.firstName" class="mt-1 block text-sm text-red-600">{{ errors.firstName }}</span>
        </label>
        <label for="shipping-last-name" class="block text-sm font-medium text-neutral-950">
          {{ $t('copy.lastName_e5j6io') }}
          <input id="shipping-last-name" v-model="address.lastName" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
          <span v-if="errors.lastName" class="mt-1 block text-sm text-red-600">{{ errors.lastName }}</span>
        </label>
      </div>

      <label for="shipping-phone" class="block text-sm font-medium text-neutral-950">
        {{ $t('copy.phoneNumber_gc0vlk') }}
        <input id="shipping-phone" v-model="address.phone" autocomplete="tel" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
        <span v-if="errors.phone" class="mt-1 block text-sm text-red-600">{{ errors.phone }}</span>
        <span class="mt-1 block text-sm text-neutral-500">{{ $t('copy.thisWillOnlyBeUsedForDeliveryRelated_1ug62y3') }}</span>
      </label>

      <label for="shipping-address-1" class="block text-sm font-medium text-neutral-950">
        {{ $t('copy.address_v2y2ur') }}
        <input
          id="shipping-address-1"
          v-model="address.address1"
          autocomplete="address-line1"
          class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand"
          :placeholder="$t('copy.streetAddress_s2mvn6')"
        >
        <span v-if="errors.address1" class="mt-1 block text-sm text-red-600">{{ errors.address1 }}</span>
      </label>

      <label for="shipping-address-2" class="block text-sm font-medium text-neutral-950">
        {{ $t('copy.apartmentSuiteOrDeliveryNote_376deu') }}
        <input
          id="shipping-address-2"
          v-model="address.address2"
          autocomplete="address-line2"
          class="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-brand"
          :placeholder="$t('copy.optional_1yfbac9')"
        >
      </label>

      <div class="grid gap-4 sm:grid-cols-3">
        <label for="shipping-city" class="block text-sm font-medium text-neutral-950">
          {{ $t('copy.city_142k4ma') }}
          <input id="shipping-city" v-model="address.city" autocomplete="address-level2" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
          <span v-if="errors.city" class="mt-1 block text-sm text-red-600">{{ errors.city }}</span>
        </label>
        <label for="shipping-state" class="block text-sm font-medium text-neutral-950">
          {{ $t('copy.state_8awmmu') }}
          <select id="shipping-state" v-model="address.state" autocomplete="address-level1" class="mt-2 h-12 w-full border border-neutral-950 bg-white px-4 outline-none focus:border-brand">
            <option value="">{{ $t('copy.select_1k9b7dt') }}</option>
            <option v-for="state in US_STATES" :key="state.value" :value="state.value">
              {{ state.label }}
            </option>
          </select>
          <span v-if="errors.state" class="mt-1 block text-sm text-red-600">{{ errors.state }}</span>
        </label>
        <label for="shipping-zip-code" class="block text-sm font-medium text-neutral-950">
          {{ $t('copy.zipCode_1cs87sp') }}
          <input id="shipping-zip-code" v-model="address.zipCode" autocomplete="postal-code" class="mt-2 h-12 w-full border border-neutral-950 px-4 outline-none focus:border-brand">
          <span v-if="errors.zipCode" class="mt-1 block text-sm text-red-600">{{ errors.zipCode }}</span>
        </label>
      </div>
    </div>

    <fieldset v-if="methods.length" class="mt-6 border border-neutral-200 p-5">
      <legend class="px-1 text-sm font-semibold uppercase tracking-[0.08em] text-neutral-950">{{ $t('commerce.checkout.shippingMethod') }}</legend>
      <label
        v-for="method in methods"
        :key="method.id"
        :for="`shipping-method-${method.id}`"
        class="mt-4 flex cursor-pointer items-start gap-3"
      >
        <input
          :id="`shipping-method-${method.id}`"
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
