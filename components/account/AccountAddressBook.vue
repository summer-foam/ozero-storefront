<template>
  <div class="grid gap-8 lg:grid-cols-[1fr_24rem]">
    <section class="space-y-4">
      <h2 class="text-lg font-semibold text-neutral-950">Saved addresses</h2>

      <div v-if="addresses.length" class="grid gap-4 md:grid-cols-2">
        <article
          v-for="address in addresses"
          :key="address.id || `${address.firstName}-${address.zipCode}`"
          class="border border-neutral-200 bg-white p-5"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold text-neutral-950">
                {{ address.firstName }} {{ address.lastName }}
              </p>
              <p v-if="address.isDefault" class="mt-1 text-xs font-medium uppercase tracking-[0.12em] text-brand">
                Default
              </p>
            </div>
            <UButton size="xs" variant="ghost" color="neutral" @click="editAddress(address)">
              Edit
            </UButton>
          </div>

          <address class="mt-4 space-y-1 text-sm not-italic text-neutral-600">
            <p>{{ address.address }}</p>
            <p v-if="address.address2">{{ address.address2 }}</p>
            <p>{{ [address.city, address.state, address.zipCode].filter(Boolean).join(', ') }}</p>
            <p>{{ address.countryRegion }}</p>
            <p v-if="address.phone">{{ address.phone }}</p>
          </address>
        </article>
      </div>

      <EmptyState
        v-else
        icon="i-lucide-map-pin"
        title="No saved addresses"
        description="Add an address to speed up checkout."
        class="border border-neutral-200"
      />
    </section>

    <form class="space-y-4 border border-neutral-200 bg-white p-5" novalidate @submit.prevent="onSubmit">
      <div>
        <h2 class="text-lg font-semibold text-neutral-950">{{ form.id ? 'Update address' : 'Add address' }}</h2>
        <p class="mt-1 text-sm text-neutral-500">Saved addresses are used during checkout.</p>
      </div>

      <UAlert
        v-if="message"
        color="success"
        variant="soft"
        icon="i-lucide-check"
        title="Address saved"
        :description="message"
      />

      <UAlert
        v-if="error"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        title="Could not save address"
        :description="error"
      />

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <label class="block text-sm font-medium text-neutral-950" for="address-first-name">
          First name
          <input id="address-first-name" v-model="form.firstName" class="account-input" autocomplete="given-name">
        </label>
        <label class="block text-sm font-medium text-neutral-950" for="address-last-name">
          Last name
          <input id="address-last-name" v-model="form.lastName" class="account-input" autocomplete="family-name">
        </label>
      </div>

      <label class="block text-sm font-medium text-neutral-950" for="address-country">
        Country/region
        <input id="address-country" v-model="form.countryRegion" class="account-input" autocomplete="country-name">
      </label>

      <label class="block text-sm font-medium text-neutral-950" for="address-line-1">
        Address
        <input id="address-line-1" v-model="form.address" class="account-input" autocomplete="address-line1">
      </label>

      <label class="block text-sm font-medium text-neutral-950" for="address-line-2">
        Apartment, suite, etc.
        <input id="address-line-2" v-model="form.location" class="account-input" autocomplete="address-line2">
      </label>

      <div class="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
        <label class="block text-sm font-medium text-neutral-950" for="address-city">
          City
          <input id="address-city" v-model="form.city" class="account-input" autocomplete="address-level2">
        </label>
        <label class="block text-sm font-medium text-neutral-950" for="address-state">
          State
          <input id="address-state" v-model="form.state" class="account-input" autocomplete="address-level1">
        </label>
        <label class="block text-sm font-medium text-neutral-950" for="address-zip">
          ZIP/postal code
          <input id="address-zip" v-model="form.zipCode" class="account-input" autocomplete="postal-code">
        </label>
      </div>

      <label class="block text-sm font-medium text-neutral-950" for="address-phone">
        Phone
        <input id="address-phone" v-model="form.phone" class="account-input" autocomplete="tel">
      </label>

      <label class="flex items-center gap-3 text-sm text-neutral-700" for="address-default">
        <input id="address-default" v-model="form.isDefault" type="checkbox" class="size-4 border-neutral-300">
        Use as default address
      </label>

      <p v-if="validationError" class="text-sm text-red-600">{{ validationError }}</p>

      <div class="flex gap-3">
        <UButton type="submit" color="neutral" :loading="saving" :disabled="saving">
          Save address
        </UButton>
        <UButton v-if="form.id" type="button" variant="ghost" color="neutral" @click="resetForm">
          Clear
        </UButton>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import type { SaveAccountAddressRequest } from '~~/services/api/member'
import type { AccountAddress, AccountProfile } from '~~/types/account'

const props = defineProps<{
  addresses: AccountAddress[]
  profile: AccountProfile
  saving?: boolean
  error?: string
  message?: string
}>()

const emit = defineEmits<{
  save: [body: SaveAccountAddressRequest]
}>()

const validationError = ref('')

const form = reactive<SaveAccountAddressRequest>({
  customerId: props.profile.id,
  countryRegion: props.profile.countryRegion,
  firstName: props.profile.firstName,
  lastName: props.profile.lastName,
  address: props.profile.address1,
  location: props.profile.address2,
  city: props.profile.city,
  state: props.profile.province,
  zipCode: props.profile.zip,
  phone: props.profile.tel,
  isDefault: false,
  type: 0,
})

function resetForm() {
  form.id = undefined
  form.customerId = props.profile.id
  form.countryRegion = props.profile.countryRegion
  form.firstName = props.profile.firstName
  form.lastName = props.profile.lastName
  form.address = props.profile.address1
  form.location = props.profile.address2
  form.city = props.profile.city
  form.state = props.profile.province
  form.zipCode = props.profile.zip
  form.phone = props.profile.tel
  form.isDefault = false
  form.type = 0
  validationError.value = ''
}

function editAddress(address: AccountAddress) {
  form.id = address.id
  form.customerId = address.customerId || props.profile.id
  form.countryRegion = address.countryRegion
  form.firstName = address.firstName
  form.lastName = address.lastName
  form.address = address.address
  form.location = address.address2
  form.city = address.city
  form.state = address.state
  form.zipCode = address.zipCode
  form.phone = address.phone
  form.isDefault = address.isDefault
  form.type = address.type
  validationError.value = ''
}

function onSubmit() {
  validationError.value = ''
  const required = [form.firstName, form.lastName, form.countryRegion, form.address, form.city, form.zipCode, form.phone]
  if (required.some(value => !String(value ?? '').trim())) {
    validationError.value = 'Please complete the required address fields.'
    return
  }

  emit('save', { ...form, customerId: form.customerId || props.profile.id })
}
</script>

<style scoped>
.account-input {
  margin-top: 0.5rem;
  height: 3rem;
  width: 100%;
  border: 1px solid rgb(212 212 212);
  background: white;
  padding: 0 1rem;
  font-size: 1rem;
  color: rgb(10 10 10);
  outline: none;
  transition: border-color 150ms ease;
}

.account-input:focus {
  border-color: rgb(10 10 10);
}
</style>
