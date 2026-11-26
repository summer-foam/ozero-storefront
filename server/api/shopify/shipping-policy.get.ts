import { createError, defineEventHandler, getQuery, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { readShippingPolicy } from '~~/config/shipping-policy'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { resolveStorefrontContext } from '~~/config/storefront-markets'
import { resolveAllowedUsdCountriesForRequest } from '~~/server/utils/shopify/markets'
import { readShopifyShippingPolicy } from '~~/server/utils/shopify/shipping-policy'

export default defineEventHandler(async (event) => {
  const runtime = useRuntimeConfig(event)
  const shopifyConfig = runtime.shopify as ShopifyRuntimeConfig
  const query = getQuery(event)
  const rawCountry = Array.isArray(query.country) ? query.country[0] : query.country
  let countryCode: string
  try {
    const allowedCountries = await resolveAllowedUsdCountriesForRequest(shopifyConfig, rawCountry)
    countryCode = resolveStorefrontContext(
      { country: rawCountry === undefined ? undefined : String(rawCountry) },
      allowedCountries ? { allowedCountries } : {},
    ).countryCode
  }
  catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 400, statusMessage: 'Invalid shipping policy country' })
  }

  const fallback = readShippingPolicy(runtime.public as Record<string, unknown>)

  try {
    const policy = await readShopifyShippingPolicy(shopifyConfig, countryCode)
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return { policy, source: 'shopify' as const }
  }
  catch {
    // Graceful fallback when read_shipping is not yet approved or Shopify Admin is temporarily unreachable.
    setResponseHeader(event, 'cache-control', 'no-store')
    return { policy: fallback, source: 'fallback' as const }
  }
})
