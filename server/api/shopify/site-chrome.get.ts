import { localizeShopifyContentLinks, mapShopifyFooterGroups, mapShopifyMenuLinks } from '~~/services/adapters/shopify-menu.adapter'
import { parseShopifyContentContext } from '~~/server/utils/shopify/content-context'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { mapShopifyAnnouncements } from '~~/services/adapters/shopify-announcement.adapter'
import { mapShopifyNewsletterPromotion } from '~~/services/adapters/shopify-newsletter-promotion.adapter'
import { mapShopifySocialLinks } from '~~/services/adapters/shopify-social-link.adapter'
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
  const context = parseShopifyContentContext(getQuery(event))
  try {
    const config = runtimeShopifyConfig()
    const client = createConfiguredStorefrontGraphqlClient(config)
    const content = await fetchShopifySiteChrome(client, context)
    const internalHosts = [config.storeDomain, content.primaryDomainHost, new URL(String(useRuntimeConfig().public.siteUrl || 'https://localhost')).hostname].filter(Boolean)

    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return {
      announcements: localizeShopifyContentLinks(mapShopifyAnnouncements(content.announcements), internalHosts, context.locale),
      headerLinks: mapShopifyMenuLinks(content.headerMenu?.items ?? [], internalHosts, context.locale),
      footerGroups: mapShopifyFooterGroups(content.footerMenu, internalHosts, context.locale),
      socialLinks: mapShopifySocialLinks(content.socialLinks),
      newsletterPromotion: mapShopifyNewsletterPromotion(content.newsletterPromotions),
      hasPublishedBlog: content.hasPublishedBlog,
      ...(content.shopId ? { shopId: content.shopId } : {}),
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
