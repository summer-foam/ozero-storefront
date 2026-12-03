import { createError, defineEventHandler, getQuery, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { BLOG_ENABLED } from '~~/config/blog'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import {
  ShopifyConfigurationError,
  ShopifyGraphqlError,
  createConfiguredStorefrontGraphqlClient,
} from '~~/services/shopify/storefront.client'
import {
  ShopifyPredictiveSearchInputError,
  fetchShopifyPredictiveSearch,
  parseShopifyPredictiveSearchRequest,
} from '~~/services/shopify/predictive-search'
import { resolveAllowedUsdCountriesForRequest } from '~~/server/utils/shopify/markets'
import { buildStorefrontCacheKey, withStorefrontCache } from '~~/server/utils/shopify/storefront-cache'

function runtimeShopifyConfig(): ShopifyRuntimeConfig {
  const runtime = useRuntimeConfig()
  const shopify = runtime.shopify as Partial<ShopifyRuntimeConfig> | undefined
  return shopify?.storeDomain !== undefined
    ? {
        storeDomain: String(shopify.storeDomain ?? ''),
        storefrontPrivateToken: String(shopify.storefrontPrivateToken ?? ''),
        storefrontApiVersion: String(shopify.storefrontApiVersion ?? ''),
        defaultCurrency: String(shopify.defaultCurrency ?? ''),
        customerAccountClientId: String(shopify.customerAccountClientId ?? ''),
        customerAccountClientSecret: String(shopify.customerAccountClientSecret ?? ''),
        adminApiToken: String(shopify.adminApiToken ?? ''),
      }
    : readShopifyRuntimeConfig(process.env)
}

export default defineEventHandler(async (event) => {
  try {
    const query = getQuery(event) as Record<string, unknown>
    const config = runtimeShopifyConfig()
    const allowedCountries = await resolveAllowedUsdCountriesForRequest(config, query.country)
    const request = parseShopifyPredictiveSearchRequest(query, allowedCountries ? { allowedCountries } : {})
    const blogHandle = BLOG_ENABLED && request.language === 'EN' ? useRuntimeConfig(event).blogHandle.trim() : ''
    const cacheKey = buildStorefrontCacheKey({
      domain: config.storeDomain,
      endpoint: 'predictive-search',
      country: request.country,
      language: request.language,
      params: { q: request.query.toLowerCase(), limit: request.limit, blogHandle },
    })

    const result = await withStorefrontCache({
      key: cacheKey,
      ttlSeconds: 60,
      tags: ['search', 'catalog', 'collections'],
      loader: async () => {
        const client = createConfiguredStorefrontGraphqlClient(config)
        return await fetchShopifyPredictiveSearch(request, client, blogHandle)
      },
    })
    setResponseHeader(event, 'cache-control', 'public, max-age=30, s-maxage=60')
    return result
  }
  catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    if (error instanceof ShopifyPredictiveSearchInputError) {
      throw createError({ statusCode: 400, statusMessage: error.message })
    }
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Predictive search is not configured' })
    }
    if (error instanceof ShopifyGraphqlError) {
      throw createError({ statusCode: 502, statusMessage: 'Predictive search is temporarily unavailable' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Predictive search is temporarily unavailable' })
  }
})
