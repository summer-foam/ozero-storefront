import { resolveShopifyContentContext } from '~~/server/utils/shopify/content-context'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { fetchShopifySearchTerms } from '~~/services/shopify/search-terms'
import { buildStorefrontCacheKey, withStorefrontCache } from '~~/server/utils/shopify/storefront-cache'
import { ShopifyConfigurationError, createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'

export default defineEventHandler(async (event) => {
  const runtime = useRuntimeConfig()
  const shopify = runtime.shopify as Partial<ShopifyRuntimeConfig> | undefined
  const config = shopify?.storeDomain !== undefined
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
  const context = await resolveShopifyContentContext(getQuery(event), config)
  try {
    const cacheKey = buildStorefrontCacheKey({
      domain: config.storeDomain,
      endpoint: 'search-terms',
      country: context.country,
      language: context.language,
    })

    const words = await withStorefrontCache({
      key: cacheKey,
      ttlSeconds: 300,
      tags: ['search', 'content', 'metaobjects'],
      loader: () => fetchShopifySearchTerms(createConfiguredStorefrontGraphqlClient(config), context),
    })
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return { words }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify search terms are not configured' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify search terms are temporarily unavailable' })
  }
})
