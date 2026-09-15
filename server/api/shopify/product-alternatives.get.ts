import { readShopifySitemap } from '~~/server/utils/shopify/sitemap'
import { isIndexableStorefrontPath } from '~~/utils/storefront-seo'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'

export default defineEventHandler(async (event) => {
  const path = getQuery(event).path
  if (typeof path !== 'string' || !/^\/(?:(?:ja|ko)\/)?product\/[\p{L}\p{N}_%-]+$/u.test(path)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid product path' })
  }
  if (!isIndexableStorefrontPath(path)) return []
  try {
    const snapshot = await readShopifySitemap(useRuntimeConfig().shopify as ShopifyRuntimeConfig)
    return snapshot.find(product => product.loc === path)?.alternatives ?? []
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Product alternatives temporarily unavailable' })
  }
})
