import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { resolveAllowedUsdCountriesForRequest } from '~~/server/utils/shopify/markets'
import { buildStorefrontCacheKey, withStorefrontCache } from '~~/server/utils/shopify/storefront-cache'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import { loadShopifySupportContent, parseShopifySupportQuery } from '~~/server/utils/shopify/support'

export default defineEventHandler(async (event) => {
  try {
    const runtime = useRuntimeConfig()
    const config = (runtime.shopify as ShopifyRuntimeConfig | undefined) ?? readShopifyRuntimeConfig(process.env)
    const query = getQuery(event) as Record<string, unknown>
    const allowedCountries = await resolveAllowedUsdCountriesForRequest(config, query.country)
    const { page, context } = parseShopifySupportQuery(query, allowedCountries ? { allowedCountries } : {})
    const internalHosts = [String(config?.storeDomain ?? ''), new URL(String(runtime.public.siteUrl || 'https://localhost')).hostname]

    const cacheKey = buildStorefrontCacheKey({
      domain: config.storeDomain,
      endpoint: 'support',
      country: context.country,
      language: context.language,
      params: { page },
    })

    const result = await withStorefrontCache({
      key: cacheKey,
      ttlSeconds: 300,
      tags: ['support', 'content', 'metaobjects'],
      loader: async () => {
        const client = createConfiguredStorefrontGraphqlClient(config)
        return await loadShopifySupportContent(client, query, internalHosts, allowedCountries ? { allowedCountries } : {})
      },
    })
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return result
  }
  catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    if (error && typeof error === 'object' && 'statusCode' in error && error.statusCode === 400) throw error
    throw createError({
      statusCode: error instanceof ShopifyConfigurationError ? 503 : 502,
      statusMessage: 'Content is temporarily unavailable',
    })
  }
})
