import { useRuntimeConfig, defineCachedFunction } from 'nitropack/runtime'
import { listProductSlugs } from '~~/services/mock/product.mock'
import { parsePublicMockFlag } from '~~/config/runtime-flags'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { fetchShopifyProductSitemap } from '~~/services/shopify/sitemap'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'

// Cache a complete snapshot for both locales. Failed/partial reads never become
// a successful empty catalog; the default key hashes the server configuration.
const cachedShopifyProducts = defineCachedFunction(async (config: ShopifyRuntimeConfig) => {
  if (!config?.storeDomain || !config.storefrontPrivateToken) {
    throw new ShopifyConfigurationError('Missing Shopify sitemap configuration')
  }
  const client = createConfiguredStorefrontGraphqlClient(config, (url, options) => $fetch<unknown>(url, {
    ...options,
    timeout: 15000,
    retry: 1,
  }))
  return fetchShopifyProductSitemap(client)
}, { name: 'shopify-product-sitemap-v1', maxAge: 300, swr: false })

export default defineSitemapEventHandler(async () => {
  const runtime = useRuntimeConfig()
  if (parsePublicMockFlag(String(runtime.public.useMock))) {
    return listProductSlugs().map(slug => ({
      loc: `/product/${slug}`,
      changefreq: 'weekly' as const,
      priority: 0.8,
      _i18nTransform: true,
    }))
  }
  try {
    return await cachedShopifyProducts(runtime.shopify as ShopifyRuntimeConfig)
  } catch (error) {
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify product sitemap is not configured' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify product sitemap is temporarily unavailable' })
  }
})
