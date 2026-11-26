import { resolveStorefrontContext } from '~~/config/storefront-markets'
import type { StorefrontGraphqlClient } from './storefront.client'

export interface StorefrontMarketLanguage {
  isoCode: string
  endonymName: string
}

export interface StorefrontMarketCountry {
  isoCode: string
  name: string
  currencyCode: string
  currencySymbol: string
  availableLanguages: StorefrontMarketLanguage[]
}

export interface StorefrontMarketsPayload {
  source: 'shopify' | 'fallback'
  defaultCountryCode: string
  countries: StorefrontMarketCountry[]
}

interface StorefrontLocalizationResponse {
  localization?: {
    country?: {
      isoCode?: string | null
      name?: string | null
      currency?: { isoCode?: string | null; symbol?: string | null } | null
    } | null
    availableCountries?: Array<{
      isoCode?: string | null
      name?: string | null
      currency?: { isoCode?: string | null; symbol?: string | null } | null
      availableLanguages?: Array<{
        isoCode?: string | null
        endonymName?: string | null
      }> | null
    }> | null
  } | null
}

export const STOREFRONT_LOCALIZATION_QUERY = `
  query StorefrontLocalization($language: LanguageCode) @inContext(language: $language) {
    localization {
      country { isoCode name currency { isoCode symbol } }
      availableCountries {
        isoCode
        name
        currency { isoCode symbol }
        availableLanguages { isoCode endonymName }
      }
    }
  }
`

const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/

export async function fetchShopifyUsdMarkets(
  client: StorefrontGraphqlClient,
  language?: string,
): Promise<StorefrontMarketsPayload> {
  const shopifyLanguage = language
    ? resolveStorefrontContext({ language }).shopifyLanguage
    : undefined

  const payload = await client.query<StorefrontLocalizationResponse>(
    STOREFRONT_LOCALIZATION_QUERY,
    shopifyLanguage ? { language: shopifyLanguage } : {},
    { timeoutMs: 8_000 },
  )

  const rawCountries = payload.localization?.availableCountries
  if (!Array.isArray(rawCountries)) {
    throw new Error('Invalid Shopify localization response')
  }

  const seen = new Set<string>()
  const countries: StorefrontMarketCountry[] = []

  for (const entry of rawCountries) {
    const isoCode = String(entry?.isoCode ?? '').trim().toUpperCase()
    const currencyCode = String(entry?.currency?.isoCode ?? '').trim().toUpperCase()
    if (!COUNTRY_CODE_PATTERN.test(isoCode) || currencyCode !== 'USD' || seen.has(isoCode)) {
      continue
    }
    seen.add(isoCode)

    const availableLanguages: StorefrontMarketLanguage[] = []
    const seenLanguages = new Set<string>()
    for (const lang of entry?.availableLanguages ?? []) {
      const langCode = String(lang?.isoCode ?? '').trim().toUpperCase()
      const endonymName = String(lang?.endonymName ?? '').trim()
      if (!langCode || seenLanguages.has(langCode)) continue
      seenLanguages.add(langCode)
      availableLanguages.push({
        isoCode: langCode,
        endonymName: endonymName || langCode,
      })
    }

    countries.push({
      isoCode,
      name: String(entry?.name ?? '').trim() || isoCode,
      currencyCode: 'USD',
      currencySymbol: String(entry?.currency?.symbol ?? '').trim() || '$',
      availableLanguages,
    })
  }

  if (!countries.length) {
    throw new Error('No USD markets are configured in Shopify localization')
  }

  const activeIso = String(payload.localization?.country?.isoCode ?? '').trim().toUpperCase()
  const activeCurrency = String(payload.localization?.country?.currency?.isoCode ?? '').trim().toUpperCase()
  const defaultCountryCode = activeCurrency === 'USD' && seen.has(activeIso)
    ? activeIso
    : (seen.has('US') ? 'US' : countries[0]!.isoCode)

  return {
    source: 'shopify',
    defaultCountryCode,
    countries,
  }
}
