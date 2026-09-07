export type StorefrontLocaleCode = 'en' | 'ja' | 'en-GB' | 'es' | 'en-CA'
export type EnabledStorefrontLocaleCode = 'en' | 'ja'

export interface StorefrontMarket {
  locale: StorefrontLocaleCode
  language: string
  countryCode: string
  name: string
  nativeName: string
  currency: string
  enabled: boolean
  checkoutEnabled: boolean
}

export const DEFAULT_STOREFRONT_LOCALE: EnabledStorefrontLocaleCode = 'en'

export const STOREFRONT_MARKETS = [
  {
    locale: 'en',
    language: 'en-US',
    countryCode: 'US',
    name: 'English',
    nativeName: 'English',
    currency: 'USD',
    enabled: true,
    checkoutEnabled: true,
  },
  {
    locale: 'ja',
    language: 'ja-JP',
    countryCode: 'JP',
    name: 'Japanese',
    nativeName: '日本語',
    currency: 'JPY',
    enabled: true,
    checkoutEnabled: false,
  },
  {
    locale: 'en-GB',
    language: 'en-GB',
    countryCode: 'GB',
    name: 'English (United Kingdom)',
    nativeName: 'English (UK)',
    currency: 'GBP',
    enabled: false,
    checkoutEnabled: false,
  },
  {
    locale: 'es',
    language: 'es-MX',
    countryCode: 'MX',
    name: 'Spanish',
    nativeName: 'Español',
    currency: 'MXN',
    enabled: false,
    checkoutEnabled: false,
  },
  {
    locale: 'en-CA',
    language: 'en-CA',
    countryCode: 'CA',
    name: 'English (Canada)',
    nativeName: 'English (Canada)',
    currency: 'CAD',
    enabled: false,
    checkoutEnabled: false,
  },
] as const satisfies readonly StorefrontMarket[]

export type EnabledStorefrontMarket = Extract<(typeof STOREFRONT_MARKETS)[number], { enabled: true }>

export const ENABLED_STOREFRONT_MARKETS: readonly EnabledStorefrontMarket[]
  = STOREFRONT_MARKETS.filter((market): market is EnabledStorefrontMarket => market.enabled)

const MESSAGE_DOMAINS = ['common', 'commerce', 'account', 'content', 'copy'] as const

export const STOREFRONT_I18N_LOCALES = ENABLED_STOREFRONT_MARKETS.map(market => ({
  code: market.locale,
  name: market.nativeName,
  language: market.language,
  files: MESSAGE_DOMAINS.map(domain => `${market.locale}/${domain}.json`),
}))

export function findStorefrontMarket(locale: string | null | undefined): StorefrontMarket | undefined {
  return STOREFRONT_MARKETS.find(market => market.locale === locale)
}

export function findEnabledStorefrontMarket(
  locale: string | null | undefined,
): EnabledStorefrontMarket | undefined {
  return ENABLED_STOREFRONT_MARKETS.find(market => market.locale === locale)
}

export function getStorefrontMarket(locale: string | null | undefined): StorefrontMarket {
  return findStorefrontMarket(locale) ?? STOREFRONT_MARKETS[0]
}

export function getEnabledStorefrontMarket(locale: string | null | undefined): EnabledStorefrontMarket {
  return findEnabledStorefrontMarket(locale) ?? ENABLED_STOREFRONT_MARKETS[0]!
}

export function localeCodeFromPath(path: string): EnabledStorefrontLocaleCode {
  const segment = path.split(/[/?#]/).filter(Boolean)[0]
  return findEnabledStorefrontMarket(segment)?.locale ?? DEFAULT_STOREFRONT_LOCALE
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const KNOWN_LOCALE_PREFIX = new RegExp(
  `^/(?:${STOREFRONT_MARKETS.map(market => escapeRegExp(market.locale)).join('|')})(?=/|$)`,
)

export function localizeStorefrontPath(
  path: string,
  locale: string | null | undefined,
): string {
  if (/^[a-z][a-z\d+.-]*:/i.test(path) || path.startsWith('//')) return path

  const suffixIndex = path.search(/[?#]/)
  const pathname = suffixIndex >= 0 ? path.slice(0, suffixIndex) : path
  const suffix = suffixIndex >= 0 ? path.slice(suffixIndex) : ''
  const unprefixed = pathname.replace(KNOWN_LOCALE_PREFIX, '') || '/'
  const market = getEnabledStorefrontMarket(locale)

  if (market.locale === DEFAULT_STOREFRONT_LOCALE) return `${unprefixed}${suffix}`
  const localized = unprefixed === '/' ? `/${market.locale}` : `/${market.locale}${unprefixed}`
  return `${localized}${suffix}`
}
