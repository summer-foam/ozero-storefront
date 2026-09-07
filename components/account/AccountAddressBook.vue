<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-lg font-semibold text-neutral-950">{{ $t('account.profile.savedAddresses') }}</h2>
        <p class="mt-1 text-sm text-neutral-500">{{ $t('account.profile.shippingAddressesHelp') }}</p>
      </div>
      <UButton color="neutral" icon="i-lucide-plus" @click="openAddModal">
        {{ $t('account.profile.addAddress') }}
      </UButton>
    </div>

    <UAlert
      v-if="message"
      color="success"
      variant="soft"
      icon="i-lucide-check"
      :title="$t('copy.addressBookUpdated_5mxp2r')"
      :description="message"
    />

    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      :title="$t('copy.couldNotUpdateAddressBook_1g5m1rd')"
      :description="error"
    />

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
              {{ $t('copy.default_76b532') }}
            </p>
          </div>
          <div class="flex shrink-0 gap-1">
            <UButton size="xs" variant="ghost" color="neutral" @click="editAddress(address)">
              {{ $t('copy.edit_1i1lcq9') }}
            </UButton>
            <UButton size="xs" variant="ghost" color="error" @click="requestDelete(address)">
              {{ $t('copy.delete_oay2cq') }}
            </UButton>
          </div>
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
      :title="$t('copy.noSavedAddresses_5prhzt')"
      description="Add an address to speed up checkout."
      class="border border-neutral-200"
    >
      <template #action>
        <UButton color="neutral" @click="openAddModal">{{ $t('account.profile.addAddress') }}</UButton>
      </template>
    </EmptyState>

    <UModal v-model:open="formModalOpen" :close="false" :ui="{ content: 'sm:max-w-2xl' }">
      <template #content="{ close }">
        <form class="max-h-[85vh] overflow-y-auto p-6" novalidate @submit.prevent="onSubmit">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h3 class="text-2xl font-semibold tracking-tight text-neutral-950">{{ formTitle }}</h3>
              <p class="mt-2 text-sm text-neutral-500">{{ $t('account.profile.shippingAddressesHelp') }}</p>
              <div class="mt-3 h-1 w-6 bg-brand" />
            </div>
            <button type="button" class="modal-close" :aria-label="$t('copy.closeAddressEditor_uujnjs')" @click="close">
              <UIcon name="i-lucide-x" class="size-5" />
            </button>
          </div>

          <UAlert
            v-if="message"
            class="mt-5"
            color="success"
            variant="soft"
            icon="i-lucide-check"
            :title="$t('copy.addressSaved_1qclf2g')"
            :description="message"
          />

          <UAlert
            v-if="error"
            class="mt-5"
            color="error"
            variant="soft"
            icon="i-lucide-circle-alert"
            :title="$t('copy.couldNotSaveAddress_13f4d1k')"
            :description="error"
          />

          <div class="mt-5 grid gap-4 sm:grid-cols-2">
            <label class="block text-sm font-medium text-neutral-950" for="address-first-name">
              {{ $t('copy.firstName_16fb7ko') }}
              <input id="address-first-name" v-model="form.firstName" class="account-input" autocomplete="given-name">
            </label>
            <label class="block text-sm font-medium text-neutral-950" for="address-last-name">
              {{ $t('copy.lastName_e5j6io') }}
              <input id="address-last-name" v-model="form.lastName" class="account-input" autocomplete="family-name">
            </label>
          </div>

          <label class="mt-4 block text-sm font-medium text-neutral-950" for="address-country">
            {{ $t('copy.countryRegion_tv9qrq') }}
            <input id="address-country" v-model="form.countryRegion" class="account-input" autocomplete="country-name">
          </label>

          <label class="mt-4 block text-sm font-medium text-neutral-950" for="address-line-1">
            {{ $t('copy.address_v2y2ur') }}
            <input id="address-line-1" v-model="form.address" class="account-input" autocomplete="address-line1">
          </label>

          <label class="mt-4 block text-sm font-medium text-neutral-950" for="address-line-2">
            {{ $t('copy.apartmentSuiteEtc_1gppklr') }}
            <input id="address-line-2" v-model="form.location" class="account-input" autocomplete="address-line2">
          </label>

          <div class="mt-4 grid gap-4 sm:grid-cols-3">
            <label class="block text-sm font-medium text-neutral-950" for="address-city">
              {{ $t('copy.city_142k4ma') }}
              <input id="address-city" v-model="form.city" class="account-input" autocomplete="address-level2">
            </label>
            <label class="block text-sm font-medium text-neutral-950" for="address-state">
              {{ $t('copy.state_8awmmu') }}
              <input id="address-state" v-model="form.state" class="account-input" autocomplete="address-level1">
            </label>
            <label class="block text-sm font-medium text-neutral-950" for="address-zip">
              {{ $t('copy.zipPostalCode_196kanb') }}
              <input id="address-zip" v-model="form.zipCode" class="account-input" autocomplete="postal-code">
            </label>
          </div>

          <label class="mt-4 block text-sm font-medium text-neutral-950" for="address-phone">
            {{ $t('copy.phone_kb2lhr') }}
            <input id="address-phone" v-model="form.phone" class="account-input" autocomplete="tel">
          </label>

          <label class="mt-5 flex items-center gap-3 text-sm text-neutral-700" for="address-default">
            <input id="address-default" v-model="form.isDefault" type="checkbox" class="size-4 border-neutral-300">
            {{ $t('copy.useAsDefaultAddress_2fjd49') }}
          </label>

          <p v-if="validationError" class="mt-4 text-sm text-red-600">{{ validationError }}</p>

          <div class="mt-6 flex flex-col gap-3 sm:flex-row">
            <UButton type="submit" color="neutral" :loading="saving" :disabled="saving">
              {{ $t('copy.saveAddress_d0zb7s') }}
            </UButton>
            <UButton type="button" variant="ghost" color="neutral" :disabled="saving" @click="close">
              {{ $t('account.auth.cancel') }}
            </UButton>
          </div>
        </form>
      </template>
    </UModal>

    <UModal v-model:open="deleteModalOpen" :close="false" :ui="{ content: 'sm:max-w-md' }">
      <template #content="{ close }">
        <div class="p-6">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h3 class="text-2xl font-semibold tracking-tight text-neutral-950">{{ $t('account.profile.deleteAddress') }}</h3>
              <div class="mt-3 h-1 w-6 bg-brand" />
            </div>
            <button type="button" class="modal-close" :aria-label="$t('copy.closeDeleteConfirmation_evrnn')" @click="closeDeleteModal(close)">
              <UIcon name="i-lucide-x" class="size-5" />
            </button>
          </div>

          <p class="mt-5 text-sm leading-6 text-neutral-600">
            {{ $t('copy.thisWillRemoveTheSavedAddressFor_9j8g7u') }}
            <strong class="text-neutral-950">{{ selectedAddressName }}</strong>{{ $t('copy.youCanAddItAgainLaterIfNeeded_1a2iuhw') }}
          </p>

          <UAlert
            v-if="error"
            class="mt-5"
            color="error"
            variant="soft"
            icon="i-lucide-circle-alert"
            :title="$t('copy.couldNotDeleteAddress_ahyuu')"
            :description="error"
          />

          <div class="mt-6 flex flex-col gap-3 sm:flex-row">
            <UButton color="error" :loading="deleting" :disabled="deleting" @click="confirmDelete">
              {{ $t('copy.deleteAddress_5dt5iu') }}
            </UButton>
            <UButton variant="ghost" color="neutral" :disabled="deleting" @click="closeDeleteModal(close)">
              {{ $t('account.auth.cancel') }}
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import type { SaveAccountAddressRequest } from '~~/services/api/member'
import type { AccountAddress, AccountProfile } from '~~/types/account'

const props = defineProps<{
  addresses: AccountAddress[]
  profile: AccountProfile
  saving?: boolean
  deleting?: boolean
  error?: string
  message?: string
}>()

const emit = defineEmits<{
  save: [body: SaveAccountAddressRequest]
  delete: [id: string | number]
}>()

const formModalOpen = ref(false)
const deleteModalOpen = ref(false)
const validationError = ref('')
const selectedAddress = ref<AccountAddress | null>(null)
const pendingSave = ref(false)
const pendingDelete = ref(false)

const formTitle = computed(() => form.id ? 'Update address' : 'Add address')
const selectedAddressName = computed(() => {
  const address = selectedAddress.value
  if (!address) return 'this address'
  return [address.firstName, address.lastName].filter(Boolean).join(' ') || 'this address'
})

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

watch(() => props.message, (message) => {
  if (!message) return
  if (pendingSave.value) {
    formModalOpen.value = false
    resetForm()
    pendingSave.value = false
  }
  if (pendingDelete.value) {
    deleteModalOpen.value = false
    selectedAddress.value = null
    pendingDelete.value = false
  }
})

watch(() => props.error, (error) => {
  if (!error) return
  pendingSave.value = false
  pendingDelete.value = false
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

function openAddModal() {
  resetForm()
  formModalOpen.value = true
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
  formModalOpen.value = true
}

function requestDelete(address: AccountAddress) {
  selectedAddress.value = address
  deleteModalOpen.value = true
}

function closeDeleteModal(close: () => void) {
  selectedAddress.value = null
  pendingDelete.value = false
  close()
}

function onSubmit() {
  validationError.value = ''
  const required = [form.firstName, form.lastName, form.countryRegion, form.address, form.city, form.zipCode, form.phone]
  if (required.some(value => !String(value ?? '').trim())) {
    validationError.value = 'Please complete the required address fields.'
    return
  }

  pendingSave.value = true
  emit('save', { ...form, customerId: form.customerId || props.profile.id })
}

function confirmDelete() {
  if (!selectedAddress.value?.id) return
  pendingDelete.value = true
  emit('delete', selectedAddress.value.id)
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

.modal-close {
  display: inline-flex;
  height: 2rem;
  width: 2rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: rgb(10 10 10);
}
</style>
