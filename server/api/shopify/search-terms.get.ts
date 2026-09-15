import { parseShopifyContentContext } from '~~/server/utils/shopify/content-context'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { fetchShopifySearchTerms } from '~~/services/shopify/search-terms'
import { ShopifyConfigurationError, createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'

export default defineEventHandler(async (event) => {
  const context = parseShopifyContentContext(getQuery(event))
  try {
    const runtime = useRuntimeConfig()
    const shopify = runtime.shopify as Partial<ShopifyRuntimeConfig> | undefined
    const config = shopify?.storeDomain !== undefined
      ? {
          storeDomain: String(shopify.storeDomain ?? ''),
          storefrontPrivateToken: String(shopify.storefrontPrivateToken ?? ''),
          storefrontApiVersion: String(shopify.storefrontApiVersion ?? ''),
        }
      : readShopifyRuntimeConfig(process.env)
    const words = await fetchShopifySearchTerms(createConfiguredStorefrontGraphqlClient(config), context)
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return { words }
  } catch (error) {
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify search terms are not configured' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify search terms are temporarily unavailable' })
  }
})
