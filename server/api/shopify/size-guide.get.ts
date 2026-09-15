import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import { fetchShopifySizeGuide } from '~~/services/shopify/size-guide'
import type { SizeGuideResponse } from '~~/types/size-guide'

const loadSizeGuide = defineCachedFunction(async (config: ShopifyRuntimeConfig): Promise<SizeGuideResponse> => {
  const client = createConfiguredStorefrontGraphqlClient(config, async (url, options) => {
    return $fetch(url, { ...options, timeout: 10000, retry: 0 })
  })
  const groups = await fetchShopifySizeGuide(client)
  return { groups, fetchedAt: Date.now() }
}, {
  name: 'ozero-size-guide', maxAge: 60, swr: false,
  getKey: config => `${config.storeDomain}:${config.storefrontApiVersion}`,
})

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
