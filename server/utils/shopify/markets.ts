import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import {
  ENABLED_STOREFRONT_MARKETS,
  STATIC_USD_COUNTRY_CODES,
  resolveStorefrontContext,
} from '~~/config/storefront-markets'
import {
  fetchShopifyUsdMarkets,
  type StorefrontMarketCountry,
  type StorefrontMarketsPayload,
} from '~~/services/shopify/localization'
import { createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import { buildStorefrontCacheKey, withStorefrontCache } from './storefront-cache'

const STATIC_COUNTRY_NAMES: Record<string, Record<string, string>> = {
  EN: { US: 'United States', JP: 'Japan', KR: 'South Korea' },
  JA: { US: 'アメリカ合衆国', JP: '日本', KR: '韓国' },
  KO: { US: '미국', JP: '일본', KR: '대한민국' },
}

const STATIC_USD_CODE_SET = new Set<string>(STATIC_USD_COUNTRY_CODES)

export function getStaticFallbackUsdMarkets(language = 'EN'): StorefrontMarketsPayload {
  const resolvedLanguage = resolveStorefrontContext({ language }).shopifyLanguage
  const names = STATIC_COUNTRY_NAMES[resolvedLanguage] ?? STATIC_COUNTRY_NAMES.EN!
  const availableLanguages = ENABLED_STOREFRONT_MARKETS.map(market => ({
    isoCode: market.shopifyLanguage,
    endonymName: market.nativeName,
  }))

  const countries: StorefrontMarketCountry[] = ENABLED_STOREFRONT_MARKETS
    .filter(market => market.currency === 'USD')
    .map(market => ({
      isoCode: market.countryCode,
      name: names[market.countryCode] ?? market.countryCode,
      currencyCode: 'USD',
      currencySymbol: '$',
      availableLanguages,
    }))

  return {
    source: 'fallback',
    defaultCountryCode: 'US',
    countries,
  }
}

export async function readStorefrontMarkets(
  config: ShopifyRuntimeConfig,
  language = 'EN',
): Promise<StorefrontMarketsPayload> {
  const shopifyLanguage = resolveStorefrontContext({ language }).shopifyLanguage
  if (!config?.storeDomain || !config?.storefrontPrivateToken) {
    return getStaticFallbackUsdMarkets(shopifyLanguage)
  }

  try {
    const key = buildStorefrontCacheKey({
      domain: config.storeDomain,
      endpoint: 'markets',
      language: shopifyLanguage,
      params: { apiVersion: config.storefrontApiVersion || '2026-07' },
    })

    return await withStorefrontCache({
      key,
      ttlSeconds: 300,
      tags: ['markets'],
      shouldCache: payload => payload.source === 'shopify' && payload.countries.length > 0,
      loader: () => {
        const client = createConfiguredStorefrontGraphqlClient(config)
        return fetchShopifyUsdMarkets(client, shopifyLanguage)
      },
    })
  }
  catch {
    return getStaticFallbackUsdMarkets(shopifyLanguage)
  }
}

/**
 * Resolve the allowed USD country code set for server API boundaries.
 * Static USD countries (`US`, `JP`, `KR`) avoid a cold-start localization round-trip,
 * while any other 2-letter country code checks the cached Shopify USD markets.
 */
export async function resolveAllowedUsdCountriesForRequest(
  config: ShopifyRuntimeConfig | undefined,
  rawCountry?: unknown,
): Promise<ReadonlySet<string> | undefined> {
  if (rawCountry === undefined) return undefined
  if (typeof rawCountry !== 'string') return STATIC_USD_CODE_SET
  const normalized = rawCountry.trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(normalized)) return STATIC_USD_CODE_SET
  if (STATIC_USD_CODE_SET.has(normalized)) return STATIC_USD_CODE_SET
  if (!config?.storeDomain || !config?.storefrontPrivateToken) return STATIC_USD_CODE_SET

  const markets = await readStorefrontMarkets(config)
  return new Set(markets.countries.map(country => country.isoCode.toUpperCase()))
}
