import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { buildStorefrontCacheKey, withStorefrontCache } from '~~/server/utils/shopify/storefront-cache'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import { fetchShopifySizeGuide } from '~~/services/shopify/size-guide'
import type { SizeGuideResponse } from '~~/types/size-guide'

async function loadSizeGuide(config: ShopifyRuntimeConfig): Promise<SizeGuideResponse> {
  const cacheKey = buildStorefrontCacheKey({
    domain: config.storeDomain,
    endpoint: 'size-guide',
    params: { apiVersion: config.storefrontApiVersion || '2026-07' },
  })
  return await withStorefrontCache({
    key: cacheKey,
    ttlSeconds: 300,
    tags: ['size-guide', 'content', 'metaobjects'],
    loader: async () => {
      const client = createConfiguredStorefrontGraphqlClient(config, async (url, options) => {
        return $fetch(url, { ...options, timeout: 10000, retry: 0 })
      })
      const groups = await fetchShopifySizeGuide(client)
      return { groups, fetchedAt: Date.now() }
    },
  })
}

export default defineEventHandler(async (event) => {
  // Application caching is bounded; never cache a failed response in a browser/CDN.
  setResponseHeader(event, 'cache-control', 'no-store')
  try {
    const config = useRuntimeConfig().shopify as ShopifyRuntimeConfig | undefined
    return await loadSizeGuide(config ?? readShopifyRuntimeConfig(process.env))
  } catch (error) {
    throw createError({
      statusCode: error instanceof ShopifyConfigurationError ? 503 : 502,
      statusMessage: 'Size guide is temporarily unavailable',
    })
  }
})
