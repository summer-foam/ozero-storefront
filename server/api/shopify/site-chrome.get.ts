import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { mapShopifyAnnouncements } from '~~/services/adapters/shopify-announcement.adapter'
import { mapShopifyFooterGroups, mapShopifyMenuLinks } from '~~/services/adapters/shopify-menu.adapter'
import { fetchShopifySiteChrome } from '~~/services/shopify/content'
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
    const config = runtimeShopifyConfig()
    const client = createConfiguredStorefrontGraphqlClient(config)
    const content = await fetchShopifySiteChrome(client)
    const internalHosts = [config.storeDomain, content.primaryDomainHost].filter(Boolean)

    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return {
      announcements: mapShopifyAnnouncements(content.announcements),
      headerLinks: mapShopifyMenuLinks(content.headerMenu?.items ?? [], internalHosts),
      footerGroups: mapShopifyFooterGroups(content.footerMenu, internalHosts),
    }
  }
  catch (error) {
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify site navigation is not configured' })
    }
    if (error instanceof ShopifyGraphqlError) {
      throw createError({ statusCode: 502, statusMessage: 'Shopify site navigation is temporarily unavailable' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify site navigation is temporarily unavailable' })
  }
})
