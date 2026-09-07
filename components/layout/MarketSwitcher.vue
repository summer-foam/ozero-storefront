<template>
  <div class="inline-flex items-center gap-2 text-xs" :class="props.compact ? '' : 'text-sm'">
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

const props = defineProps<{ compact?: boolean }>()

const { locale, setLocale, t } = useI18n()
const selectId = useId()
const marketOptions = ENABLED_STOREFRONT_MARKETS.map(market => ({
  label: `${market.nativeName} · ${market.currency}`,
  value: market.locale,
}))

async function switchMarket(targetLocale: unknown) {
  if (typeof targetLocale !== 'string') return
  const next = findEnabledStorefrontMarket(targetLocale)
  if (!next || next.locale === locale.value) return
  await setLocale(next.locale)
}
</script>
