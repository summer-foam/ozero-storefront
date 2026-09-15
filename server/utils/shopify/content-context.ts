import { createError } from 'h3'
import { resolveStorefrontContext } from '~~/config/storefront-markets'

/** Validate public context before creating or calling an upstream client. */
export function parseShopifyContentContext(query: Record<string, unknown>) {
  try {
    const market = resolveStorefrontContext({ country: query.country, language: query.language ?? query.locale })
    if (query.locale !== undefined && resolveStorefrontContext({ language: query.locale }).locale !== market.locale) throw new Error('Conflicting locale')
    return { country: market.countryCode, language: market.shopifyLanguage, locale: market.locale }
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid storefront context' })
  }
}
