import { isBlogAccessible } from '~~/config/blog'
import { parseBlogQuery } from '~~/server/utils/shopify/blog'
import { fetchBlogPage } from '~~/services/shopify/blog'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const runtime = useRuntimeConfig()
  if (!isBlogAccessible(import.meta.dev, runtime.public.blogPreview)) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  const query = parseBlogQuery(getQuery(event))
  try {
    const config = runtime.shopify as ShopifyRuntimeConfig
    return await fetchBlogPage(createConfiguredStorefrontGraphqlClient(config), runtime.blogHandle, query, [config.storeDomain, new URL(runtime.public.siteUrl).hostname])
  } catch (error) {
    throw createError({ statusCode: error instanceof ShopifyConfigurationError ? 503 : 502, statusMessage: 'Articles are temporarily unavailable' })
  }
})
