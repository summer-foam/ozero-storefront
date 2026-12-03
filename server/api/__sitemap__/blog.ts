import { useRuntimeConfig } from 'nitropack/runtime'
import { BLOG_ENABLED } from '~~/config/blog'
import { STOREFRONT_I18N_LOCALES } from '~~/config/storefront-markets'
import { fetchBlogPage } from '~~/services/shopify/blog'
import { createConfiguredStorefrontGraphqlClient, ShopifyConfigurationError } from '~~/services/shopify/storefront.client'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'

export default defineSitemapEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!BLOG_ENABLED) return []
  const runtime = useRuntimeConfig()
  try {
    if (!runtime.blogHandle?.trim()) throw new ShopifyConfigurationError('Blog handle is not configured')
    const client = createConfiguredStorefrontGraphqlClient(runtime.shopify as ShopifyRuntimeConfig)
    const urls = new Set<string>()
    const cursors = new Set<string>()
    let after: string | undefined
    for (let page = 0; page < 1000; page++) {
      const result = await fetchBlogPage(client, runtime.blogHandle, { after })
      for (const post of result.posts) urls.add(`/blog/${encodeURIComponent(post.slug)}`)
      if (!result.pageInfo.hasNextPage) return [...urls].map(loc => ({
        loc,
        _i18nTransform: false,
        _sitemap: STOREFRONT_I18N_LOCALES.find(locale => locale.code === 'en')!.language,
      }))
      const next = result.pageInfo.endCursor
      if (!next || cursors.has(next)) throw createError({ statusCode: 502, statusMessage: 'Invalid blog sitemap cursor' })
      cursors.add(next)
      after = next
    }
    throw createError({ statusCode: 502, statusMessage: 'Blog sitemap limit exceeded' })
  } catch (error) {
    throw createError({
      statusCode: error instanceof ShopifyConfigurationError ? 503 : 502,
      statusMessage: error instanceof ShopifyConfigurationError ? 'Blog sitemap is not configured' : 'Blog sitemap is temporarily unavailable',
    })
  }
})
