import { defineCachedFunction } from 'nitropack/runtime'
import { INDEXABLE_STOREFRONT_MARKETS } from '~~/config/storefront-markets'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { fetchShopifyStorefrontSitemap } from '~~/services/shopify/sitemap'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'

// Include release configuration in the cache key so disabling a market cannot
// reuse the previous build's indexable snapshot. Failures are never cached.
const cachedSitemap = defineCachedFunction(async (config: ShopifyRuntimeConfig, _release: string) => {
  if (!config?.storeDomain || !config.storefrontPrivateToken) throw new ShopifyConfigurationError('Missing Shopify sitemap configuration')
  const client = createConfiguredStorefrontGraphqlClient(config, (url, options) => $fetch<unknown>(url, { ...options, timeout: 15000, retry: 1 }))
  return fetchShopifyStorefrontSitemap(client)
}, { name: 'shopify-storefront-sitemap-v3', maxAge: 300, swr: false })

export function readShopifySitemap(config: ShopifyRuntimeConfig) {
  return cachedSitemap(config, INDEXABLE_STOREFRONT_MARKETS.map(market => `${market.countryCode}:${market.shopifyLanguage}`).join(','))
}
