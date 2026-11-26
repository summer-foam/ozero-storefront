import { resolveStorefrontContext } from '~~/config/storefront-markets'
import type { ShopifyCatalogContext } from '~~/services/api/shopify'
import type { StorefrontGraphqlClient } from './storefront.client'
import {
  mapShopifyBlogPost,
  mapShopifyBlogPostSummary,
  type ShopifyArticleNode,
} from '~~/services/adapters/shopify-blog.adapter'
import type { BlogPost, BlogPostSummary } from '~~/types/blog'

export interface ShopifyBlogListResult {
  posts: BlogPostSummary[]
  pageInfo: {
    hasNextPage: boolean
    endCursor?: string | null
  }
}

export const SHOPIFY_BLOG_ARTICLES_QUERY = `query StorefrontBlogArticles(
  $first: Int!
  $after: String
  $country: CountryCode!
  $language: LanguageCode!
) @inContext(country: $country, language: $language) {
  articles(first: $first, after: $after, sortKey: PUBLISHED_AT, reverse: true) {
    nodes {
      id
      handle
      title
      excerpt
      publishedAt
      tags
      image { url altText }
      authorV2 { name }
      blog { handle title }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}`

export const SHOPIFY_BLOG_ARTICLE_BY_HANDLE_QUERY = `query StorefrontBlogArticleByHandle(
  $handle: String!
  $country: CountryCode!
  $language: LanguageCode!
) @inContext(country: $country, language: $language) {
  blogs(first: 10) {
    nodes {
      handle
      title
      articleByHandle(handle: $handle) {
        id
        handle
        title
        excerpt
        contentHtml
        publishedAt
        tags
        image { url altText }
        authorV2 { name }
        blog { handle title }
        seo { title description }
      }
    }
  }
}`

interface ArticlesPayload {
  articles?: {
    nodes?: ShopifyArticleNode[] | null
    pageInfo?: { hasNextPage: boolean; endCursor?: string | null } | null
  } | null
}

interface ArticleByHandlePayload {
  blogs?: {
    nodes?: Array<{
      handle?: string | null
      title?: string | null
      articleByHandle?: ShopifyArticleNode | null
    }> | null
  } | null
}

export async function fetchShopifyBlogArticles(
  client: StorefrontGraphqlClient,
  options: { first?: number; after?: string | null } = {},
  context: ShopifyCatalogContext = {},
): Promise<ShopifyBlogListResult> {
  const market = resolveStorefrontContext(context)
  const first = Math.min(50, Math.max(1, Number.isInteger(options.first) ? options.first! : 12))
  const payload = await client.query<ArticlesPayload>(SHOPIFY_BLOG_ARTICLES_QUERY, {
    first,
    after: options.after ?? null,
    country: market.countryCode,
    language: market.shopifyLanguage,
  })
  const nodes = payload.articles?.nodes ?? []
  const posts = nodes
    .map(node => mapShopifyBlogPostSummary(node, market.language))
    .filter((post): post is BlogPostSummary => Boolean(post))
  return {
    posts,
    pageInfo: {
      hasNextPage: Boolean(payload.articles?.pageInfo?.hasNextPage),
      endCursor: payload.articles?.pageInfo?.endCursor ?? null,
    },
  }
}

export async function fetchShopifyBlogArticleByHandle(
  client: StorefrontGraphqlClient,
  handle: string,
  context: ShopifyCatalogContext = {},
): Promise<BlogPost | null> {
  const normalized = handle.trim()
  if (!normalized || normalized.length > 255 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(normalized)) {
    return null
  }
  const market = resolveStorefrontContext(context)
  const payload = await client.query<ArticleByHandlePayload>(SHOPIFY_BLOG_ARTICLE_BY_HANDLE_QUERY, {
    handle: normalized,
    country: market.countryCode,
    language: market.shopifyLanguage,
  })
  const blogs = payload.blogs?.nodes ?? []
  const match = blogs.find(blog => blog?.articleByHandle)?.articleByHandle
  if (!match) return null
  return mapShopifyBlogPost(match, market.language)
}
