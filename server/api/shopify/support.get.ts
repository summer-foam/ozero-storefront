import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import { loadShopifySupportContent } from '~~/server/utils/shopify/support'

export default defineEventHandler(async (event) => {
  try {
    const runtime = useRuntimeConfig()
    const config = runtime.shopify as ShopifyRuntimeConfig | undefined
    const client = createConfiguredStorefrontGraphqlClient(config ?? readShopifyRuntimeConfig(process.env))
    const result = await loadShopifySupportContent(client, getQuery(event), [String(config?.storeDomain ?? ''), new URL(String(runtime.public.siteUrl || 'https://localhost')).hostname])
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return result
  }
  catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    if (error && typeof error === 'object' && 'statusCode' in error && error.statusCode === 400) throw error
    throw createError({
      statusCode: error instanceof ShopifyConfigurationError ? 503 : 502,
      statusMessage: 'Content is temporarily unavailable',
    })
  }
})
