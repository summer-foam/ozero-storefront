<template>
  <form class="address-form grid gap-4 sm:grid-cols-2" @submit.prevent="submit">
    <label v-for="field in fields" :key="field" :for="`${prefix}-${field}`">{{ $t(`account.portal.${field}`) }}
      <USelect v-if="field === 'countryCode'" :id="`${prefix}-${field}`" :model-value="form.countryCode" :items="countryItems" :placeholder="$t('account.portal.selectCountry')" required autocomplete="country" :disabled="busy" color="neutral" size="xl" class="mt-2 min-h-11 w-full" @update:model-value="changeCountry" />
      <USelect v-else-if="field === 'provinceCode'" :id="`${prefix}-${field}`" v-model="form.provinceCode" :items="provinceItems" :placeholder="$t(!form.countryCode ? 'account.portal.selectCountryFirst' : provinces.length ? 'account.portal.selectProvince' : 'account.portal.provinceNotRequired')" :required="provinces.length > 0" :disabled="busy || !form.countryCode || (!provinces.length && !unknownProvince)" autocomplete="address-level1" color="neutral" size="xl" class="mt-2 min-h-11 w-full" />
      <input v-else :id="`${prefix}-${field}`" v-model="form[field]" :required="required.includes(field)" maxlength="150" :autocomplete="autocomplete[field]">
    </label>
    <label v-if="showDefault" :for="`${prefix}-default`" class="flex items-center gap-2 sm:col-span-2"><input :id="`${prefix}-default`" v-model="form.isDefault" type="checkbox">{{ $t('account.portal.makeDefault') }}</label>
    <p v-if="regionError" role="alert" class="text-sm text-red-600 sm:col-span-2">{{ $t('account.portal.selectValidRegion') }}</p>
    <div class="flex gap-3 sm:col-span-2"><UButton type="submit" color="neutral" :loading="busy">{{ $t('account.portal.saveAddress') }}</UButton><UButton type="button" color="neutral" variant="ghost" @click="$emit('cancel')">{{ $t('account.portal.cancel') }}</UButton></div>
  </form>
</template>
<script setup lang="ts">
import type { CustomerAddressInput } from '~~/types/customer-profile'
import addressRegions from '~~/data/address-regions/countries.json'
const props = withDefaults(defineProps<{ address?: CustomerAddressInput | null; busy?: boolean; showDefault?: boolean; prefix?: string }>(), { address: null, showDefault: true, prefix: 'saved-address' })
const emit = defineEmits<{ save: [address: CustomerAddressInput]; cancel: [] }>()
const { locale } = useI18n()
const regionName = (region: { name: string; nameJa: string }) => locale.value === 'ja' ? region.nameJa : region.name
const countries = computed(() => [...addressRegions].sort((a, b) => regionName(a).localeCompare(regionName(b), locale.value)))
function editable(address?: CustomerAddressInput | null): CustomerAddressInput {
  return { firstName: address?.firstName ?? '', lastName: address?.lastName ?? '', company: address?.company ?? '', address1: address?.address1 ?? '', address2: address?.address2 ?? '', city: address?.city ?? '', provinceCode: address?.provinceCode?.trim().toUpperCase() ?? '', countryCode: address?.countryCode?.trim().toUpperCase() ?? '', zip: address?.zip ?? '', phone: address?.phone ?? '', isDefault: address?.isDefault ?? false }
}
const form = reactive(editable(props.address))
const regionError = ref(false)
const selectedCountry = computed(() => addressRegions.find(item => item.code === form.countryCode))
const provinces = computed(() => selectedCountry.value?.provinces ?? [])
// Keep existing codes visible if Shopify adds a region after this local data snapshot.
const unknownCountry = computed(() => Boolean(form.countryCode && !selectedCountry.value && form.countryCode === props.address?.countryCode))
const unknownProvince = computed(() => Boolean(form.provinceCode && !provinces.value.some(item => item.code === form.provinceCode) && form.countryCode === props.address?.countryCode && form.provinceCode === props.address?.provinceCode))
const countryItems = computed(() => [
  ...(unknownCountry.value ? [{ label: form.countryCode, value: form.countryCode }] : []),
  ...countries.value.map(country => ({ label: regionName(country), value: country.code })),
])
const provinceItems = computed(() => [
  ...(unknownProvince.value ? [{ label: form.provinceCode, value: form.provinceCode }] : []),
  ...provinces.value.map(province => ({ label: regionName(province), value: province.code })),
])
watch(() => props.address, value => { Object.assign(form, editable(value)); regionError.value = false })
const fields = ['firstName','lastName','company','countryCode','address1','address2','city','provinceCode','zip','phone'] as const
const required: readonly string[] = ['address1','city','countryCode']
const autocomplete: Record<string, string> = { firstName: 'given-name', lastName: 'family-name', company: 'organization', address1: 'address-line1', address2: 'address-line2', city: 'address-level2', provinceCode: 'address-level1', countryCode: 'country', zip: 'postal-code', phone: 'tel' }
function changeCountry(value: string) { form.countryCode = value; form.provinceCode = ''; regionError.value = false }
function submit() {
  if (props.busy) return
  regionError.value = (!selectedCountry.value && !unknownCountry.value) || (provinces.value.length > 0 && !provinces.value.some(item => item.code === form.provinceCode) && !unknownProvince.value)
  if (!regionError.value && required.every(key => String(form[key as keyof CustomerAddressInput] || '').trim())) emit('save', editable(form))
}
</script>
<style scoped>
.address-form label { font-size: .875rem; font-weight: 500; }
.address-form input:not([type=checkbox]) { display: block; width: 100%; margin-top: .5rem; padding: .7rem .8rem; min-height: 44px; border: 1px solid #d4d4d4; border-radius: .25rem; font-size: 1rem; background: white; }
.address-form input:focus { outline: 2px solid #171717; outline-offset: 2px; }
</style>
