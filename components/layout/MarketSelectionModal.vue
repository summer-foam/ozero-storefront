<template>
  <UModal
    :open="open"
    :title="t('common.market.title')"
    :description="t('common.market.description')"
    :dismissible="!busy"
    :close="{ disabled: busy }"
    :content="{ onCloseAutoFocus: restoreFocus }"
    :ui="{
      content: 'max-w-md rounded-none bg-white text-neutral-950 ring-neutral-200',
      header: 'border-0 px-6 pt-8 pb-0 sm:px-8',
      title: 'text-2xl font-semibold tracking-tight',
      description: 'mt-3 text-sm leading-6 text-neutral-600',
      body: 'px-6 py-6 sm:px-8',
      footer: 'flex-col gap-3 border-0 px-6 pt-0 pb-8 sm:px-8',
    }"
    @update:open="updateOpen"
  >
    <template #body>
      <div class="space-y-5">
        <div>
          <p :id="`${countrySelectId}-label`" class="mb-2 block text-xs font-semibold uppercase tracking-[0.1em] text-neutral-700">
            {{ t('common.market.country') }}
          </p>
          <USelect
            :id="countrySelectId"
            v-model="draftCountry"
            :aria-labelledby="`${countrySelectId}-label`"
            :items="countryOptions"
            :disabled="busy"
            size="xl"
            class="w-full"
            :ui="{ base: 'rounded-none bg-white text-neutral-950 ring-neutral-300' }"
          />
        </div>
        <div>
          <p :id="`${languageSelectId}-label`" class="mb-2 block text-xs font-semibold uppercase tracking-[0.1em] text-neutral-700">
            {{ t('common.market.language') }}
          </p>
          <USelect
            :id="languageSelectId"
            v-model="draftLocale"
            :aria-labelledby="`${languageSelectId}-label`"
            :items="languageOptions"
            :disabled="busy"
            size="xl"
            class="w-full"
            :ui="{ base: 'rounded-none bg-white text-neutral-950 ring-neutral-300' }"
          />
        </div>
      </div>
      <p class="mt-4 text-xs leading-5 text-neutral-500">{{ t('common.market.currencyNote') }}</p>
      <p class="mt-1.5 text-xs leading-5 text-neutral-500">{{ t('common.market.note') }}</p>
      <p v-if="errorMessage" role="alert" class="mt-5 text-sm leading-6 text-red-700">{{ errorMessage }}</p>
    </template>
    <template #footer>
      <UButton
        color="neutral"
        block
        size="xl"
        class="min-h-12 rounded-none justify-center bg-neutral-950 font-medium text-white hover:bg-neutral-800"
        :disabled="busy"
        :loading="busy"
        @click="submit"
      >{{ retrySelected ? t('common.market.retryCart') : t('common.market.confirm') }}</UButton>
      <UButton
        color="neutral"
        variant="link"
        block
        class="min-h-11 justify-center text-neutral-700 underline underline-offset-4"
        :disabled="busy"
        @click="updateOpen(false)"
      >{{ t('common.market.cancel') }}</UButton>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { ENABLED_STOREFRONT_MARKETS } from '~~/config/storefront-markets'
import type { MarketSwitchResult } from '~~/composables/useMarketSwitch'

const props = defineProps<{ open: boolean, returnFocus?: HTMLElement | null }>()
const emit = defineEmits<{ 'update:open': [open: boolean] }>()
const { t } = useI18n()
const cart = useCartStore()
const storefront = useStorefrontMarket()
const { switching, switchMarket, retryCurrentMarket } = useMarketSwitch()
const countrySelectId = useId()
const languageSelectId = useId()
const draftCountry = ref(storefront.countryCode.value)
const draftLocale = ref(storefront.locale.value)
const submitting = ref(false)
const busy = computed(() => submitting.value || switching.value || cart.checkoutPending)
const outcome = ref<MarketSwitchResult['status'] | null>(null)

const countryOptions = computed(() => {
  const list = storefront.countries.value
  const currentCode = storefront.countryCode.value
  const options = list.map(country => ({
    label: `${country.name} (${country.currencyCode})`,
    value: country.isoCode,
  }))
  if (currentCode && !options.some(option => option.value === currentCode)) {
    options.unshift({ label: `${currentCode} (USD)`, value: currentCode })
  }
  return options
})

const languageOptions = computed(() => ENABLED_STOREFRONT_MARKETS
  .filter(market => market.listed || market.locale === storefront.locale.value)
  .map(market => ({ label: market.nativeName, value: market.locale })))

const retrySelected = computed(() =>
  outcome.value === 'cart-sync-failed'
  && draftCountry.value === storefront.countryCode.value
  && draftLocale.value === storefront.locale.value,
)

const errorMessage = computed(() => {
  if (outcome.value === 'navigation-failed') return t('common.market.navigationFailed')
  if (outcome.value === 'cart-sync-failed') return t('common.market.cartSyncFailed')
  if (outcome.value === 'invalid') return t('common.market.invalid')
  if (outcome.value === 'busy') return t('common.market.busy')
  return ''
})

watch(() => props.open, open => {
  if (open) {
    draftCountry.value = storefront.countryCode.value
    draftLocale.value = storefront.locale.value
    outcome.value = null
    void storefront.loadMarkets()
  }
}, { immediate: true })

function updateOpen(open: boolean) {
  if (!open && busy.value) return
  emit('update:open', open)
}

async function submit() {
  if (busy.value) return
  submitting.value = true
  try {
    const result = retrySelected.value
      ? await retryCurrentMarket()
      : await switchMarket({ countryCode: draftCountry.value, locale: draftLocale.value })
    outcome.value = result.status
    if (result.status === 'cart-sync-failed') {
      draftCountry.value = storefront.countryCode.value
      draftLocale.value = storefront.locale.value
    }
    if (result.status === 'switched' || result.status === 'unchanged') emit('update:open', false)
  }
  finally {
    submitting.value = false
  }
}

function restoreFocus(event: Event) {
  if (props.returnFocus?.isConnected) {
    event.preventDefault()
    props.returnFocus.focus()
  }
}
</script>
