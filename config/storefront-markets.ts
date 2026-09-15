export type StorefrontLocaleCode = 'en' | 'ja' | 'ko' | 'en-GB' | 'es' | 'en-CA'
export type EnabledStorefrontLocaleCode = 'en' | 'ja' | 'ko'

export interface StorefrontMarket {
  locale: StorefrontLocaleCode
  language: string
  shopifyLanguage: string
  countryCode: string
  name: string
  nativeName: string
  currency: string
  enabled: boolean
  listed: boolean
  indexable: boolean
  checkoutEnabled: boolean
}

export const DEFAULT_STOREFRONT_LOCALE: EnabledStorefrontLocaleCode = 'en'

export const STOREFRONT_MARKETS = [
  {
    locale: 'en',
    language: 'en-US',
    shopifyLanguage: 'EN',
    countryCode: 'US',
    name: 'English',
    nativeName: 'English',
    currency: 'USD',
    enabled: true,
    listed: true,
    indexable: true,
    checkoutEnabled: true,
  },
  {
    locale: 'ja',
    language: 'ja-JP',
    shopifyLanguage: 'JA',
    countryCode: 'JP',
    name: 'Japanese',
    nativeName: '日本語',
    currency: 'USD',
    enabled: true,
    listed: false,
    indexable: false,
    checkoutEnabled: false,
  },
  {
    locale: 'ko',
    language: 'ko-KR',
    shopifyLanguage: 'KO',
    countryCode: 'KR',
    name: 'Korean',
    nativeName: '한국어',
    currency: 'USD',
    enabled: true,
    listed: false,
    indexable: false,
    checkoutEnabled: false,
  },
  {
    locale: 'en-GB',
    language: 'en-GB',
    shopifyLanguage: 'EN',
    countryCode: 'GB',
    name: 'English (United Kingdom)',
    nativeName: 'English (UK)',
    currency: 'GBP',
    enabled: false,
    listed: false,
    indexable: false,
    checkoutEnabled: false,
  },
  {
    locale: 'es',
    language: 'es-MX',
    shopifyLanguage: 'ES',
    countryCode: 'MX',
    name: 'Spanish',
    nativeName: 'Español',
    currency: 'MXN',
    enabled: false,
    listed: false,
    indexable: false,
    checkoutEnabled: false,
  },
  {
    locale: 'en-CA',
    language: 'en-CA',
    shopifyLanguage: 'EN',
    countryCode: 'CA',
    name: 'English (Canada)',
    nativeName: 'English (Canada)',
    currency: 'CAD',
    enabled: false,
    listed: false,
    indexable: false,
    checkoutEnabled: false,
  },
] as const satisfies readonly StorefrontMarket[]

export type EnabledStorefrontMarket = Extract<(typeof STOREFRONT_MARKETS)[number], { enabled: true }>

export const ENABLED_STOREFRONT_MARKETS: readonly EnabledStorefrontMarket[]
  = STOREFRONT_MARKETS.filter((market): market is EnabledStorefrontMarket => market.enabled)

// These are build-time release controls. Publishing a market requires rebuilding
// the frontend and server together after translation and checkout acceptance.
export const LISTED_STOREFRONT_MARKETS = ENABLED_STOREFRONT_MARKETS.filter(market => market.listed)
export const INDEXABLE_STOREFRONT_MARKETS = ENABLED_STOREFRONT_MARKETS.filter(market => market.indexable)

export interface StorefrontContextInput {
  country?: unknown
  language?: unknown
}

/** Strict public API boundary; absence defaults, malformed input never does. */
export function resolveStorefrontContext(input: StorefrontContextInput = {}): EnabledStorefrontMarket {
  const normalize = (value: unknown): string | undefined => {
    if (value === undefined) return undefined
    if (typeof value !== 'string' || !value.trim()) throw new Error('Invalid storefront context')
    return value.trim().toUpperCase()
  }
  const country = normalize(input.country)
  const language = normalize(input.language)
  const market = ENABLED_STOREFRONT_MARKETS.find(item =>
    (!country || item.countryCode === country)
    && (!language || [item.locale.toUpperCase(), item.language.toUpperCase(), item.shopifyLanguage].includes(language)),
  )
  if (!market) throw new Error('Unsupported storefront country/language combination')
  return market
}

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
