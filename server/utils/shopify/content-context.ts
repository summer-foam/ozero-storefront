import { createError } from 'h3'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { resolveStorefrontContext, type StorefrontContextOptions } from '~~/config/storefront-markets'
import { resolveAllowedUsdCountriesForRequest } from './markets'

/** Validate public context before creating or calling an upstream client. */
export function parseShopifyContentContext(
  query: Record<string, unknown>,
  options: StorefrontContextOptions = {},
) {
  try {
    const market = resolveStorefrontContext({ country: query.country, language: query.language ?? query.locale }, options)
    if (query.locale !== undefined && resolveStorefrontContext({ language: query.locale }, options).locale !== market.locale) throw new Error('Conflicting locale')
    return { country: market.countryCode, language: market.shopifyLanguage, locale: market.locale }
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid storefront context' })
  }
}

export async function resolveShopifyContentContext(
  query: Record<string, unknown>,
  config: ShopifyRuntimeConfig | undefined,
) {
  const allowedCountries = await resolveAllowedUsdCountriesForRequest(config, query.country)
  return parseShopifyContentContext(query, allowedCountries ? { allowedCountries } : {})
}
