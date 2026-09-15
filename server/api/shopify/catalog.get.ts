import { localizeShopifyContentLinks } from '~~/services/adapters/shopify-menu.adapter'
import { resolveStorefrontContext } from '~~/config/storefront-markets'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import {
  ShopifyConfigurationError,
  ShopifyGraphqlError,
  createConfiguredStorefrontGraphqlClient,
} from '~~/services/shopify/storefront.client'
import { fetchShopifyCatalog } from '~~/services/shopify/catalog'
import {
  parseShopifyCatalogRequest,
  ShopifyCatalogInputError,
} from '~~/server/utils/shopify/catalog'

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
    const request = parseShopifyCatalogRequest(getQuery(event))
    const config = runtimeShopifyConfig()
    const client = createConfiguredStorefrontGraphqlClient(config)

    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return localizeShopifyContentLinks(await fetchShopifyCatalog(request, client), [config.storeDomain, new URL(String(useRuntimeConfig().public.siteUrl || 'https://localhost')).hostname], resolveStorefrontContext(request).locale)
  }
  catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    if (error instanceof ShopifyCatalogInputError) {
      throw createError({ statusCode: 400, statusMessage: error.message })
    }
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify catalog is not configured' })
    }
    if (error instanceof ShopifyGraphqlError) {
      throw createError({ statusCode: 502, statusMessage: 'Shopify catalog is temporarily unavailable' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify catalog is temporarily unavailable' })
  }
})
