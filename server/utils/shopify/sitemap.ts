import { INDEXABLE_STOREFRONT_MARKETS } from '~~/config/storefront-markets'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { buildStorefrontCacheKey, withStorefrontCache } from '~~/server/utils/shopify/storefront-cache'
import { fetchShopifyStorefrontSitemap } from '~~/services/shopify/sitemap'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'

// Include release configuration in the cache key so disabling a market cannot
// reuse the previous build's indexable snapshot. Failures are never cached.
export function readShopifySitemap(config: ShopifyRuntimeConfig) {
  if (!config?.storeDomain || !config.storefrontPrivateToken) {
    return Promise.reject(new ShopifyConfigurationError('Missing Shopify sitemap configuration'))
  }
  const release = INDEXABLE_STOREFRONT_MARKETS.map(market => `${market.countryCode}:${market.shopifyLanguage}`).join(',')
  const cacheKey = buildStorefrontCacheKey({
    domain: config.storeDomain,
    endpoint: 'sitemap',
    params: { release, apiVersion: config.storefrontApiVersion || '2026-07', scope: 'catalog' },
  })
  return withStorefrontCache({
    key: cacheKey,
    ttlSeconds: 300,
    tags: ['sitemap', 'catalog', 'collections'],
    loader: () => {
      const client = createConfiguredStorefrontGraphqlClient(config, (url, options) => $fetch<unknown>(url, { ...options, timeout: 15000, retry: 1 }))
      return fetchShopifyStorefrontSitemap(client)
    },
  })
}
