import { isBlogAccessible } from '~~/config/blog'
import { fetchBlogPost } from '~~/services/shopify/blog'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const runtime = useRuntimeConfig()
  if (!isBlogAccessible(import.meta.dev, runtime.public.blogPreview)) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  const slug = getRouterParam(event, 'slug') ?? ''
  if (!/^[a-z0-9][a-z0-9-]{0,199}$/i.test(slug)) throw createError({ statusCode: 400, statusMessage: 'Invalid article handle' })
  let post
  try {
    const config = runtime.shopify as ShopifyRuntimeConfig
    post = await fetchBlogPost(createConfiguredStorefrontGraphqlClient(config), runtime.blogHandle, slug, [config.storeDomain, new URL(runtime.public.siteUrl).hostname])
  } catch (error) {
    throw createError({ statusCode: error instanceof ShopifyConfigurationError ? 503 : 502, statusMessage: 'Article is temporarily unavailable' })
  }
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Article not found' })
  return post
})
