import { useRuntimeConfig } from 'nitropack/runtime'
import { listProductSlugs } from '~~/services/mock/product.mock'
import { parsePublicMockFlag } from '~~/config/runtime-flags'
import { STOREFRONT_COLLECTIONS } from '~~/config/storefront-collections'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import { readShopifySitemap } from '~~/server/utils/shopify/sitemap'

export default defineSitemapEventHandler(async () => {
  const runtime = useRuntimeConfig()
  if (parsePublicMockFlag(String(runtime.public.useMock))) {
    return [
      ...listProductSlugs().map(slug => ({
        loc: `/product/${slug}`,
        changefreq: 'weekly' as const,
        priority: 0.8 as const,
        _i18nTransform: true,
      })),
      ...STOREFRONT_COLLECTIONS.map(collection => ({
        loc: `/collections/${collection.slug}`,
        changefreq: 'weekly' as const,
        priority: 0.7 as const,
        _i18nTransform: true,
      })),
    ]
  }
  try {
    return await readShopifySitemap(runtime.shopify as ShopifyRuntimeConfig)
  } catch (error) {
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify product sitemap is not configured' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify product sitemap is temporarily unavailable' })
  }
})
