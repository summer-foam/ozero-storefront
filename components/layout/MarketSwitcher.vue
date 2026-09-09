<template>
  <UDropdownMenu
    v-if="props.compact"
    :items="menuItems"
    :content="{ align: 'end' }"
  >
    <UButton
      icon="i-lucide-globe"
      variant="ghost"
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
import { ENABLED_STOREFRONT_MARKETS, findEnabledStorefrontMarket } from '~~/config/storefront-markets'

const props = defineProps<{ compact?: boolean, transparent?: boolean }>()

const { locale, setLocale, t } = useI18n()
const selectId = useId()
const marketOptions = ENABLED_STOREFRONT_MARKETS.map(market => ({
  label: `${market.nativeName} · ${market.currency}`,
  value: market.locale,
}))

const menuItems = computed(() => marketOptions.map(option => ({
  label: option.label,
  type: 'checkbox' as const,
  checked: option.value === locale.value,
  onSelect: () => switchMarket(option.value),
})))

async function switchMarket(targetLocale: unknown) {
  if (typeof targetLocale !== 'string') return
  const next = findEnabledStorefrontMarket(targetLocale)
  if (!next || next.locale === locale.value) return
  await setLocale(next.locale)
}
</script>
