import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { mapShopifyHomeBanners } from '~~/services/adapters/shopify-home-banner.adapter'
import { fetchShopifyHomeBannerMetaobjects } from '~~/services/shopify/content'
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
  try {
    const client = createConfiguredStorefrontGraphqlClient(runtimeShopifyConfig())
    const banners = await fetchShopifyHomeBannerMetaobjects(client)

    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return { slides: mapShopifyHomeBanners(banners) }
  }
  catch (error) {
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify content is not configured' })
    }
    if (error instanceof ShopifyGraphqlError) {
      throw createError({ statusCode: 502, statusMessage: 'Shopify content is temporarily unavailable' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify content is temporarily unavailable' })
  }
})
