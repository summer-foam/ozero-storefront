import { resolveShopifyContentContext } from '~~/server/utils/shopify/content-context'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { fetchShopifyProductRecommendations } from '~~/services/shopify/recommendations'
import { buildStorefrontCacheKey, withStorefrontCache } from '~~/server/utils/shopify/storefront-cache'
import {
  ShopifyConfigurationError,
  ShopifyGraphqlError,
  createConfiguredStorefrontGraphqlClient,
} from '~~/services/shopify/storefront.client'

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
  const query = getQuery(event)
  const config = runtimeShopifyConfig()
  const context = await resolveShopifyContentContext(query, config)
  const productId = String(query.productId ?? '').trim()
  if (!productId) throw createError({ statusCode: 400, statusMessage: 'A Shopify product ID is required' })

  try {
    const cacheKey = buildStorefrontCacheKey({
      domain: config.storeDomain,
      endpoint: 'recommendations',
      country: context.country,
      language: context.language,
      params: { productId },
    })

    const products = await withStorefrontCache({
      key: cacheKey,
      ttlSeconds: 300,
      tags: ['catalog', `product-id:${productId}`],
      resolveTags: items => items.flatMap(item => [
        ...(item.slug ? [`product:${item.slug}`] : []),
        ...(item.id ? [`product-id:${item.id}`] : []),
      ]),
      loader: async () => {
        const client = createConfiguredStorefrontGraphqlClient(config)
        return await fetchShopifyProductRecommendations({
          productId,
          ...context,
        }, client)
      },
    })
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return { products }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify catalog is not configured' })
    }
    if (error instanceof ShopifyGraphqlError) {
      throw createError({ statusCode: 502, statusMessage: 'Shopify recommendations are temporarily unavailable' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify recommendations are temporarily unavailable' })
  }
})
