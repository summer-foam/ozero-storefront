<script setup lang="ts">
import type { CustomerAddress } from '~~/types/customer-profile'
import type { ShippingAddress, ShippingEstimate } from '~~/types/shipping'

const props = defineProps<{
  address: ShippingAddress
  loading?: boolean
  selecting?: boolean
  disabled?: boolean
  estimate: ShippingEstimate
  savedAddresses?: CustomerAddress[]
}>()

const emit = defineEmits<{
  'update:address': [ShippingAddress]
  estimate: []
  selectOption: [groupId: string, handle: string]
  useSavedAddress: [address: CustomerAddress]
  open: []
}>()

const { format } = useCurrency()
const draft = reactive<ShippingAddress>({ ...props.address })

watch(() => props.address, value => Object.assign(draft, {
  address1: value.address1,
  address2: value.address2 ?? '',
  city: value.city,
  provinceCode: value.provinceCode ?? '',
  zip: value.zip,
  countryCode: value.countryCode,
}), { deep: true })

const provinceRequired = computed(() => ['US', 'CA'].includes(draft.countryCode.toUpperCase()))
const unavailableKey = computed(() => props.estimate.reason === 'no-options'
  ? 'commerce.cart.shippingEstimate.noOptions'
  : 'commerce.cart.shippingEstimate.failed')
const busy = computed(() => Boolean(props.loading || props.selecting || props.disabled))

function update<K extends keyof ShippingAddress>(key: K, value: ShippingAddress[K]) {
  draft[key] = value
  emit('update:address', { ...draft })
}

function submit(event: Event) {
  const form = event.currentTarget as HTMLFormElement
  if (busy.value || !form.checkValidity()) return
  emit('estimate')
}

function handleToggle(event: Event) {
  const details = event.currentTarget as HTMLDetailsElement
  if (details.open) emit('open')
}

function formatSavedAddressLabel(item: CustomerAddress): string {
  return [item.address1, item.city, item.provinceCode, item.zip].filter(Boolean).join(', ')
}
</script>

<template>
  <details class="border border-neutral-200 bg-white" @toggle="handleToggle">
    <summary class="cursor-pointer px-5 py-4 text-sm font-semibold text-neutral-950">
      {{ $t('commerce.cart.shippingEstimate.estimatorTitle') }}
    </summary>
    <div class="border-t border-neutral-200 p-5">
      <p class="mb-5 text-sm leading-6 text-neutral-600">{{ $t('commerce.cart.shippingEstimate.estimatorDescription') }}</p>

      <div
        v-if="savedAddresses?.length"
        class="mb-5 border border-neutral-200 bg-neutral-50 p-3.5"
        data-saved-shipping-addresses="true"
      >
        <p class="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          {{ $t('commerce.cart.shippingEstimate.savedAddresses') }}
        </p>
        <div class="mt-2.5 flex flex-wrap gap-2">
          <button
            v-for="saved in savedAddresses"
            :key="saved.id"
            type="button"
            :disabled="busy"
            class="cursor-pointer border border-neutral-300 bg-white px-3 py-1.5 text-left text-xs text-neutral-800 transition-colors hover:border-neutral-950 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
            :data-saved-address-id="saved.id"
            @click="emit('useSavedAddress', saved)"
          >
            <span v-if="saved.isDefault" class="mr-1.5 font-semibold text-neutral-950">
              {{ $t('commerce.cart.shippingEstimate.defaultBadge') }}
            </span>
            <span>{{ formatSavedAddressLabel(saved) }}</span>
          </button>
        </div>
      </div>

      <form class="grid gap-4" @submit.prevent="submit">
        <div class="grid gap-1 text-sm text-neutral-700">
          <span>{{ $t('commerce.cart.shippingEstimate.country') }}</span>
          <UInput id="shipping-country" name="countryCode" :aria-label="$t('commerce.cart.shippingEstimate.country')" :model-value="draft.countryCode" readonly class="w-full" />
        </div>
        <p class="text-xs text-neutral-500">{{ $t('commerce.cart.shippingEstimate.countryNote') }}</p>
        <div class="grid gap-1 text-sm text-neutral-700">
          <span>{{ $t('commerce.cart.shippingEstimate.address1') }}</span>
          <UInput id="shipping-address1" name="address1" :aria-label="$t('commerce.cart.shippingEstimate.address1')" :model-value="draft.address1" required autocomplete="shipping address-line1" @update:model-value="update('address1', String($event))" />
        </div>
        <div class="grid gap-1 text-sm text-neutral-700">
          <span>{{ $t('commerce.cart.shippingEstimate.address2') }}</span>
          <UInput id="shipping-address2" name="address2" :aria-label="$t('commerce.cart.shippingEstimate.address2')" :model-value="draft.address2" autocomplete="shipping address-line2" @update:model-value="update('address2', String($event))" />
        </div>
        <div class="grid gap-4 sm:grid-cols-3">
          <div class="grid gap-1 text-sm text-neutral-700">
            <span>{{ $t('commerce.cart.shippingEstimate.city') }}</span>
            <UInput id="shipping-city" name="city" :aria-label="$t('commerce.cart.shippingEstimate.city')" :model-value="draft.city" required autocomplete="shipping address-level2" @update:model-value="update('city', String($event))" />
          </div>
          <div class="grid gap-1 text-sm text-neutral-700">
            <span>{{ $t('commerce.cart.shippingEstimate.province') }}</span>
            <UInput id="shipping-province" name="provinceCode" :aria-label="$t('commerce.cart.shippingEstimate.province')" :model-value="draft.provinceCode" :required="provinceRequired" autocomplete="shipping address-level1" @update:model-value="update('provinceCode', String($event))" />
          </div>
          <div class="grid gap-1 text-sm text-neutral-700">
            <span>{{ $t('commerce.cart.shippingEstimate.zip') }}</span>
            <UInput id="shipping-zip" name="zip" :aria-label="$t('commerce.cart.shippingEstimate.zip')" :model-value="draft.zip" required autocomplete="shipping postal-code" @update:model-value="update('zip', String($event))" />
          </div>
        </div>
        <UButton type="submit" color="neutral" block :loading="loading" :disabled="busy">
          {{ $t('commerce.cart.shippingEstimate.estimateAction') }}
        </UButton>
      </form>

      <p v-if="loading || estimate.status === 'loading'" class="mt-4 text-sm text-neutral-600" role="status" aria-live="polite">
        {{ $t('commerce.cart.shippingEstimate.loading') }}
      </p>
      <p v-else-if="estimate.status === 'unavailable'" class="mt-4 text-sm text-neutral-600" role="status">
        {{ $t(unavailableKey) }}
      </p>
      <div v-else-if="estimate.status === 'ready'" class="mt-5 space-y-4" aria-live="polite">
        <div class="flex items-center justify-between gap-2">
          <p class="font-semibold text-neutral-950">
            {{ $t(estimate.isFrom ? 'commerce.cart.shippingEstimate.estimatedFrom' : 'commerce.cart.shippingEstimate.estimated', { amount: format((estimate.amountCents ?? 0) / 100, estimate.currency) }) }}
          </p>
          <span v-if="selecting" class="text-xs text-neutral-500">
            {{ $t('commerce.cart.shippingEstimate.updatingSelection') }}
          </span>
        </div>
        <fieldset
          v-for="(group, index) in estimate.groups"
          :key="group.id"
          class="border-t border-neutral-200 pt-3"
          :disabled="busy"
        >
          <legend class="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            {{ $t('commerce.cart.shippingEstimate.deliveryGroup', { number: index + 1 }) }}
          </legend>
          <div class="mt-2 space-y-2" role="radiogroup">
            <label
              v-for="option in group.options"
              :key="option.handle"
              :for="`shipping-option-${group.id}-${option.handle}`"
              class="flex cursor-pointer items-center justify-between gap-3 border px-3 py-2.5 text-sm transition-colors"
              :class="group.selectedHandle === option.handle
                ? 'border-neutral-950 bg-neutral-50 text-neutral-950'
                : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'"
              :data-shipping-option="option.handle"
            >
              <span class="flex items-center gap-2.5">
                <input
                  :id="`shipping-option-${group.id}-${option.handle}`"
                  type="radio"
                  :name="`shipping-group-${group.id}`"
                  :value="option.handle"
                  :checked="group.selectedHandle === option.handle"
                  class="size-4 accent-neutral-950"
                  @change="emit('selectOption', group.id, option.handle)"
                >
                <span>{{ option.title }}</span>
              </span>
              <span class="shrink-0 font-medium text-neutral-950">
                {{ option.amountCents ? format(option.amountCents / 100, estimate.currency) : $t('commerce.cart.shippingFree') }}
              </span>
            </label>
          </div>
        </fieldset>
        <p v-if="estimate.groups.some(group => Boolean(group.selectedHandle))" class="text-xs text-neutral-500">
          {{ $t('commerce.cart.shippingEstimate.selectionSyncedNote') }}
        </p>
      </div>
    </div>
  </details>
</template>
