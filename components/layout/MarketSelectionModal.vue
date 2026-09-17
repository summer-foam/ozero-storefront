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
      <p :id="`${selectId}-label`" class="mb-2 block text-xs font-semibold uppercase tracking-[0.1em] text-neutral-700">
        {{ t('common.market.country') }}
      </p>
      <USelect
        :id="selectId"
        v-model="draft"
        :aria-labelledby="`${selectId}-label`"
        :items="marketOptions"
        :disabled="busy"
        size="xl"
        class="w-full"
        :ui="{ base: 'rounded-none bg-white text-neutral-950 ring-neutral-300' }"
      />
      <p class="mt-3 text-xs leading-5 text-neutral-500">{{ t('common.market.note') }}</p>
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
const { locale, t } = useI18n()
const cart = useCartStore()
const { switching, switchMarket, retryCurrentMarket } = useMarketSwitch()
const selectId = useId()
const draft = ref(locale.value)
const submitting = ref(false)
const busy = computed(() => submitting.value || switching.value || cart.checkoutPending)
const outcome = ref<MarketSwitchResult['status'] | null>(null)
const marketOptions = computed(() => ENABLED_STOREFRONT_MARKETS
  .filter(market => market.listed || market.locale === locale.value)
  .map(market => ({ label: t(`common.market.countries.${market.countryCode}`), value: market.locale })))
const retrySelected = computed(() => outcome.value === 'cart-sync-failed' && draft.value === locale.value)
const errorMessage = computed(() => {
  if (outcome.value === 'navigation-failed') return t('common.market.navigationFailed')
  if (outcome.value === 'cart-sync-failed') return t('common.market.cartSyncFailed')
  if (outcome.value === 'invalid') return t('common.market.invalid')
  if (outcome.value === 'busy') return t('common.market.busy')
  return ''
})

watch(() => props.open, open => {
  if (open) {
    draft.value = locale.value
    outcome.value = null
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
    const result = retrySelected.value ? await retryCurrentMarket() : await switchMarket(draft.value)
    outcome.value = result.status
    if (result.status === 'cart-sync-failed') draft.value = locale.value
    if (result.status === 'switched' || result.status === 'unchanged') emit('update:open', false)
  } finally {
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
