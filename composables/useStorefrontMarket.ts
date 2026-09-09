import { getEnabledStorefrontMarket } from '~~/config/storefront-markets'

type LocaleRef = { value: string }

export function useStorefrontMarket(localeOverride?: LocaleRef) {
  const i18n = localeOverride
    ? undefined
    : useNuxtApp().$i18n as { locale?: string | LocaleRef }

  const activeLocale = computed(() => {
    if (localeOverride) return localeOverride.value

    const locale = i18n?.locale
    return typeof locale === 'string' ? locale : locale?.value ?? 'en'
  })
  const market = computed(() => getEnabledStorefrontMarket(activeLocale.value))

  return {
    market,
    locale: computed(() => market.value.locale),
    language: computed(() => market.value.language),
    countryCode: computed(() => market.value.countryCode),
    currency: computed(() => market.value.currency),
    checkoutEnabled: computed(() => market.value.checkoutEnabled),
    cacheKey(scope: string, ...parts: Array<string | number>) {
      return [scope, market.value.language, market.value.currency, ...parts].join(':')
    },
  }
}
