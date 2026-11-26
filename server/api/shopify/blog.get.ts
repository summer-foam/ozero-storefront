import { createError, defineEventHandler, getQuery, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { resolveShopifyContentContext } from '~~/server/utils/shopify/content-context'
import { buildStorefrontCacheKey, withStorefrontCache } from '~~/server/utils/shopify/storefront-cache'
import { fetchShopifyBlogArticleByHandle, fetchShopifyBlogArticles } from '~~/services/shopify/blog'
import {
  createConfiguredStorefrontGraphqlClient,
  ShopifyConfigurationError,
  ShopifyGraphqlError,
} from '~~/services/shopify/storefront.client'

function runtimeShopifyConfig(): ShopifyRuntimeConfig {
  const runtime = useRuntimeConfig()
  const shopify = runtime.shopify as Partial<ShopifyRuntimeConfig> | undefined
  return shopify?.storeDomain !== undefined
    ? {
        storeDomain: String(shopify.storeDomain ?? ''),
        storefrontPrivateToken: String(shopify.storefrontPrivateToken ?? ''),
        storefrontApiVersion: String(shopify.storefrontApiVersion ?? ''),
        defaultCurrency: String(shopify.defaultCurrency ?? ''),
        customerAccountClientId: String(shopify.customerAccountClientId ?? ''),
        customerAccountClientSecret: String(shopify.customerAccountClientSecret ?? ''),
        adminApiToken: String(shopify.adminApiToken ?? ''),
      }
    : readShopifyRuntimeConfig(process.env)
}

function firstValue(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value
  return String(raw ?? '').trim()
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const config = runtimeShopifyConfig()
  const context = await resolveShopifyContentContext(query, config)
  const slug = firstValue(query.slug)
  const after = firstValue(query.after) || null
  const rawFirst = firstValue(query.first)
  const first = rawFirst ? Number(rawFirst) : 12

  if (rawFirst && (!Number.isInteger(first) || first < 1 || first > 50)) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 400, statusMessage: 'Invalid blog page size' })
  }
  if (slug && (slug.length > 255 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(slug))) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 400, statusMessage: 'Invalid blog slug' })
  }

  try {
    if (slug) {
      const cacheKey = buildStorefrontCacheKey({
        domain: config.storeDomain,
        endpoint: 'blog-post',
        country: context.country,
        language: context.language,
        params: { slug },
      })
      const cached = await withStorefrontCache({
        key: cacheKey,
        ttlSeconds: 300,
        tags: ['blog', `article:${slug}`],
        shouldCache: value => Boolean(value.post),
        loader: async () => {
          const client = createConfiguredStorefrontGraphqlClient(config)
          return { post: await fetchShopifyBlogArticleByHandle(client, slug, context) }
        },
      })
      if (!cached.post) {
        setResponseHeader(event, 'cache-control', 'no-store')
        throw createError({ statusCode: 404, statusMessage: 'Article not found' })
      }
      setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
      return { post: cached.post }
    }

    const cacheKey = buildStorefrontCacheKey({
      domain: config.storeDomain,
      endpoint: 'blog-list',
      country: context.country,
      language: context.language,
      params: { first, after },
    })
    const result = await withStorefrontCache({
      key: cacheKey,
      ttlSeconds: 300,
      tags: ['blog'],
      resolveTags: list => list.posts.map(post => `article:${post.slug}`).filter(Boolean),
      loader: async () => {
        const client = createConfiguredStorefrontGraphqlClient(config)
        return await fetchShopifyBlogArticles(client, { first, after }, context)
      },
    })
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return result
  }
  catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) throw error
    setResponseHeader(event, 'cache-control', 'no-store')
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify blog is not configured' })
    }
    if (error instanceof ShopifyGraphqlError) {
      throw createError({ statusCode: 502, statusMessage: 'Shopify blog is temporarily unavailable' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify blog is temporarily unavailable' })
  }
})
