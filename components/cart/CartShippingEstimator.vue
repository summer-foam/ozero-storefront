<script setup lang="ts">
import type { ShippingAddress, ShippingEstimate } from '~~/types/shipping'

const props = defineProps<{
  address: ShippingAddress
  loading?: boolean
  disabled?: boolean
  estimate: ShippingEstimate
}>()
const emit = defineEmits<{
  'update:address': [ShippingAddress]
  estimate: []
}>()
const { format } = useCurrency()
const draft = reactive<ShippingAddress>({ ...props.address })

watch(() => props.address, value => Object.assign(draft, {
  address1: value.address1, address2: value.address2 ?? '', city: value.city,
  provinceCode: value.provinceCode ?? '', zip: value.zip, countryCode: value.countryCode,
}), { deep: true })

const provinceRequired = computed(() => ['US', 'CA'].includes(draft.countryCode.toUpperCase()))
const unavailableKey = computed(() => props.estimate.reason === 'no-options'
  ? 'commerce.cart.shippingEstimate.noOptions'
  : 'commerce.cart.shippingEstimate.failed')

function update<K extends keyof ShippingAddress>(key: K, value: ShippingAddress[K]) {
  draft[key] = value
  emit('update:address', { ...draft })
}

function submit(event: Event) {
  const form = event.currentTarget as HTMLFormElement
  if (props.loading || props.disabled || !form.checkValidity()) return
  emit('estimate')
}
</script>

<template>
  <details class="border border-neutral-200 bg-white">
    <summary class="cursor-pointer px-5 py-4 text-sm font-semibold text-neutral-950">
      {{ $t('commerce.cart.shippingEstimate.estimatorTitle') }}
    </summary>
    <div class="border-t border-neutral-200 p-5">
      <p class="mb-5 text-sm leading-6 text-neutral-600">{{ $t('commerce.cart.shippingEstimate.estimatorDescription') }}</p>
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
        <UButton type="submit" color="neutral" block :loading="loading" :disabled="disabled">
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
        <p class="font-semibold text-neutral-950">
          {{ $t(estimate.isFrom ? 'commerce.cart.shippingEstimate.estimatedFrom' : 'commerce.cart.shippingEstimate.estimated', { amount: format((estimate.amountCents ?? 0) / 100, estimate.currency) }) }}
        </p>
        <section v-for="(group, index) in estimate.groups" :key="group.id" class="border-t border-neutral-200 pt-3">
          <h3 class="text-xs font-semibold uppercase tracking-wide text-neutral-500">{{ $t('commerce.cart.shippingEstimate.deliveryGroup', { number: index + 1 }) }}</h3>
          <ul class="mt-2 space-y-2">
            <li v-for="option in group.options" :key="option.handle" class="flex justify-between gap-4 text-sm text-neutral-700">
              <span>{{ option.title }}</span>
              <span class="font-medium text-neutral-950">{{ option.amountCents ? format(option.amountCents / 100, estimate.currency) : $t('commerce.cart.shippingFree') }}</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </details>
</template>
