import { localizeShopifyContentLinks } from '~~/services/adapters/shopify-menu.adapter'
import { resolveShopifyContentContext } from '~~/server/utils/shopify/content-context'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { mapShopifyHomeEditorial } from '~~/services/adapters/shopify-home-editorial.adapter'
import { mapShopifyHomeTrustItems } from '~~/services/adapters/shopify-home-trust-item.adapter'
import { fetchShopifyHomeSupportingContentMetaobjects } from '~~/services/shopify/content'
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
  const config = runtimeShopifyConfig()
  const context = await resolveShopifyContentContext(getQuery(event), config)
  try {
    const internalHosts = [config.storeDomain, new URL(String(useRuntimeConfig().public.siteUrl || 'https://localhost')).hostname]
    const cacheKey = buildStorefrontCacheKey({
      domain: config.storeDomain,
      endpoint: 'home-sections',
      country: context.country,
      language: context.language,
    })

    const result = await withStorefrontCache({
      key: cacheKey,
      ttlSeconds: 300,
      tags: ['home', 'content', 'metaobjects'],
      loader: async () => {
        const client = createConfiguredStorefrontGraphqlClient(config)
        const content = await fetchShopifyHomeSupportingContentMetaobjects(client, context)
        return {
          editorial: localizeShopifyContentLinks(mapShopifyHomeEditorial(content.editorials), internalHosts, context.locale),
          trustItems: localizeShopifyContentLinks(mapShopifyHomeTrustItems(content.trustItems), internalHosts, context.locale),
        }
      },
    })

    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return result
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
