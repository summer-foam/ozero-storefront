<template>
  <UButton
    v-if="props.compact"
    icon="i-lucide-globe"
    variant="ghost"
    :disabled="switching || cart.checkoutPending"
    size="sm"
    :aria-label="t('common.market.triggerLabel', { country: current.countryCode })"
    aria-haspopup="dialog"
    class="min-h-9 gap-1.5 transition-colors duration-[450ms] ease-premium"
    :class="props.transparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
    @click="emit('open', $event)"
  >
    <span class="text-xs font-medium">{{ current.countryCode }}</span>
  </UButton>
  <div v-else class="flex w-full items-center justify-between gap-4 text-sm">
    <span class="inline-flex items-center gap-2">
      <UIcon name="i-lucide-globe" class="size-4" aria-hidden="true" />
      {{ t(`common.market.countries.${current.countryCode}`) }}
    </span>
    <button
      type="button"
      :disabled="switching || cart.checkoutPending"
      aria-haspopup="dialog"
      class="min-h-11 underline underline-offset-4 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-4 disabled:opacity-50"
      @click="emit('open', $event)"
    >{{ t('common.market.changeLocation') }}</button>
  </div>
</template>

<script setup lang="ts">
import { getEnabledStorefrontMarket } from '~~/config/storefront-markets'

const props = defineProps<{ compact?: boolean, transparent?: boolean }>()
const emit = defineEmits<{ open: [event: MouseEvent] }>()
const { locale, t } = useI18n()
const cart = useCartStore()
const { switching } = useMarketSwitch()
const current = computed(() => getEnabledStorefrontMarket(locale.value))
</script>
