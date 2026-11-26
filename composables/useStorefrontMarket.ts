import {
  ENABLED_STOREFRONT_MARKETS,
  STATIC_USD_COUNTRY_CODES,
  getAllowedUsdCountries,
  getEnabledStorefrontMarket,
  setDynamicUsdCountries,
  type StorefrontResolvedContext,
} from '~~/config/storefront-markets'
import type { StorefrontMarketCountry, StorefrontMarketsPayload } from '~~/services/shopify/localization'

type LocaleRef = { value: string }

const STATIC_COUNTRY_NAMES: Record<string, Record<string, string>> = {
  EN: { US: 'United States', JP: 'Japan', KR: 'South Korea' },
  JA: { US: 'アメリカ合衆国', JP: '日本', KR: '韓国' },
  KO: { US: '미국', JP: '일본', KR: '대한민국' },
}

const MARKETS_IN_FLIGHT = Symbol('storefront-markets-in-flight')
type MarketsNuxtApp = ReturnType<typeof useNuxtApp> & {
  [MARKETS_IN_FLIGHT]?: Map<string, Promise<StorefrontMarketsPayload>>
}

function buildFallbackCountries(shopifyLanguage = 'EN'): StorefrontMarketCountry[] {
  const names = STATIC_COUNTRY_NAMES[shopifyLanguage] ?? STATIC_COUNTRY_NAMES.EN!
  const availableLanguages = ENABLED_STOREFRONT_MARKETS.map(market => ({
    isoCode: market.shopifyLanguage,
    endonymName: market.nativeName,
  }))
  return ENABLED_STOREFRONT_MARKETS
    .filter(market => market.currency === 'USD')
    .map(market => ({
      isoCode: market.countryCode,
      name: names[market.countryCode] ?? market.countryCode,
      currencyCode: 'USD',
      currencySymbol: '$',
      availableLanguages,
    }))
}

export function useStorefrontMarket(localeOverride?: LocaleRef) {
  const nuxtApp = useNuxtApp() as MarketsNuxtApp
  const runtime = useRuntimeConfig()
  const useMock = Boolean(runtime.public.useMock)
  const i18n = localeOverride
    ? undefined
    : nuxtApp.$i18n as { locale?: string | LocaleRef }

  const activeLocale = computed(() => {
    if (localeOverride) return localeOverride.value

    const locale = i18n?.locale
    return typeof locale === 'string' ? locale : locale?.value ?? 'en'
  })

  const localeMarket = computed(() => getEnabledStorefrontMarket(activeLocale.value))

  const countryCookie = useCookie<string>('ozero_country', {
    default: () => '',
    sameSite: 'lax',
    path: '/',
  })

  const marketsState = useState<StorefrontMarketCountry[]>(
    'storefront-usd-countries',
    () => buildFallbackCountries(localeMarket.value.shopifyLanguage),
  )
  const marketsSource = useState<'shopify' | 'fallback'>('storefront-usd-countries-source', () => 'fallback')
  const marketsLoadedLanguage = useState<string>('storefront-usd-countries-language', () => '')
  const marketsLoading = useState<boolean>('storefront-usd-countries-loading', () => false)

  if (marketsSource.value === 'shopify' && marketsState.value.length) {
    setDynamicUsdCountries(marketsState.value.map(country => country.isoCode))
  }

  const allowedCountryCodes = computed<ReadonlySet<string>>(() => {
    const codes = new Set(marketsState.value.map(country => country.isoCode.toUpperCase()))
    if (codes.size) return codes
    const registered = getAllowedUsdCountries()
    return registered.size ? registered : new Set<string>(STATIC_USD_COUNTRY_CODES)
  })

  const countryCode = computed(() => {
    const selected = String(countryCookie.value ?? '').trim().toUpperCase()
    if (selected && allowedCountryCodes.value.has(selected)) {
      return selected
    }
    const localeDefault = localeMarket.value.countryCode
    if (allowedCountryCodes.value.has(localeDefault)) {
      return localeDefault
    }
    return marketsState.value[0]?.isoCode ?? 'US'
  })

  const market = computed<StorefrontResolvedContext>(() => ({
    locale: localeMarket.value.locale,
    language: localeMarket.value.language,
    shopifyLanguage: localeMarket.value.shopifyLanguage,
    countryCode: countryCode.value,
    currency: 'USD',
    checkoutEnabled: localeMarket.value.checkoutEnabled,
    indexable: localeMarket.value.indexable,
    listed: localeMarket.value.listed,
  }))

  function setCountry(nextCountryCode: string): boolean {
    const normalized = String(nextCountryCode ?? '').trim().toUpperCase()
    if (!/^[A-Z]{2}$/.test(normalized) || !allowedCountryCodes.value.has(normalized)) {
      return false
    }
    countryCookie.value = normalized
    return true
  }

  async function loadMarkets(force = false): Promise<StorefrontMarketsPayload> {
    const targetLanguage = localeMarket.value.shopifyLanguage
    if (useMock) {
      const fallback = buildFallbackCountries(targetLanguage)
      if (!marketsState.value.length) marketsState.value = fallback
      return {
        source: 'fallback',
        defaultCountryCode: 'US',
        countries: marketsState.value,
      }
    }

    if (!force && marketsSource.value === 'shopify' && marketsLoadedLanguage.value === targetLanguage && marketsState.value.length) {
      return {
        source: 'shopify',
        defaultCountryCode: marketsState.value.some(item => item.isoCode === 'US') ? 'US' : marketsState.value[0]!.isoCode,
        countries: marketsState.value,
      }
    }

    const inFlight = nuxtApp[MARKETS_IN_FLIGHT] ??= new Map()
    const existing = inFlight.get(targetLanguage)
    if (existing && !force) return existing

    const fetcher = (import.meta.server && typeof useRequestFetch === 'function'
      ? (useRequestFetch as () => typeof $fetch)()
      : $fetch) as <T>(
      url: string,
      options?: { method?: string; query?: Record<string, unknown>; retry?: number },
    ) => Promise<T>
    marketsLoading.value = true

    const request = Promise.resolve().then(async () => {
      try {
        const payload = await fetcher<StorefrontMarketsPayload>('/api/shopify/markets', {
          method: 'GET',
          query: { language: targetLanguage },
          retry: 0,
        })
        if (payload?.countries?.length) {
          marketsState.value = payload.countries
          marketsSource.value = payload.source
          marketsLoadedLanguage.value = targetLanguage
          setDynamicUsdCountries(payload.countries.map(country => country.isoCode))
          return payload
        }
      }
      catch {
        // Keep fallback/existing USD countries when Shopify localization is temporarily unreachable.
      }
      finally {
        marketsLoading.value = false
        if (inFlight.get(targetLanguage) === request) inFlight.delete(targetLanguage)
      }

      const fallback = buildFallbackCountries(targetLanguage)
      if (!marketsState.value.length) {
        marketsState.value = fallback
      }
      return {
        source: 'fallback' as const,
        defaultCountryCode: 'US',
        countries: marketsState.value,
      }
    })

    inFlight.set(targetLanguage, request)
    return request
  }

  return {
    market,
    locale: computed(() => market.value.locale),
    language: computed(() => market.value.language),
    shopifyLanguage: computed(() => market.value.shopifyLanguage),
    context: computed(() => ({ country: market.value.countryCode, language: market.value.shopifyLanguage })),
    countryCode,
    currency: computed(() => market.value.currency),
    checkoutEnabled: computed(() => market.value.checkoutEnabled),
    countries: computed(() => marketsState.value),
    allowedCountryCodes,
    marketsSource: computed(() => marketsSource.value),
    marketsLoading: computed(() => marketsLoading.value),
    setCountry,
    loadMarkets,
    cacheKey(scope: string, ...parts: Array<string | number>) {
      return [scope, market.value.countryCode, market.value.language, market.value.currency, ...parts].join(':')
    },
  }
}
