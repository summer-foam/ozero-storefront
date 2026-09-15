<template>
  <UDropdownMenu
    v-if="props.compact"
    :items="menuItems"
    :content="{ align: 'end' }"
  >
    <UButton
      icon="i-lucide-globe"
      variant="ghost"
      :disabled="switching || cart.checkoutPending"
      size="sm"
      :aria-label="t('common.market.label')"
      class="transition-colors duration-[450ms] ease-premium"
      :class="props.transparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
    />
  </UDropdownMenu>
  <div v-else class="inline-flex items-center gap-2 text-sm">
    <span class="sr-only">{{ t('common.market.label') }}</span>
    <USelect
      :id="selectId"
      :model-value="locale"
      :disabled="switching || cart.checkoutPending"
      :aria-label="t('common.market.label')"
      :items="marketOptions"
      :size="props.compact ? 'xs' : 'sm'"
      icon="i-lucide-globe"
      :ui="{ base: 'font-medium text-inherit', trailingIcon: 'text-inherit' }"
      @update:model-value="switchMarket"
    />
  </div>
</template>

<script setup lang="ts">
import { ENABLED_STOREFRONT_MARKETS } from '~~/config/storefront-markets'

const props = defineProps<{ compact?: boolean, transparent?: boolean }>()

const { locale, t } = useI18n()
const cart = useCartStore()
const { switching, switchMarket } = useMarketSwitch()
const selectId = useId()
const marketOptions = computed(() => ENABLED_STOREFRONT_MARKETS.filter(market => market.listed || market.locale === locale.value).map(market => ({
  label: `${market.countryCode} · ${market.nativeName} · ${market.currency}`,
  value: market.locale,
})))

const menuItems = computed(() => marketOptions.value.map(option => ({
  label: option.label,
  type: 'checkbox' as const,
  checked: option.value === locale.value,
  onSelect: () => switchMarket(option.value),
})))

</script>
