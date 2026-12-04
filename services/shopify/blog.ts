import type { StorefrontGraphqlClient } from './storefront.client'
import { ShopifyConfigurationError } from './storefront.client'
import { mapRelatedProducts, mapShopifyArticle, type ShopifyArticle } from '~~/services/adapters/shopify-blog.adapter'
import type { BlogCategory, BlogPage, BlogQuery, JournalPost } from '~~/types/blog'

// Match adapter precedence, including untagged articles defaulting to Stories.
const categoryQueries: Record<BlogCategory, string> = {
  'buying-guides': 'tag:"category:buying-guides"',
  'care': 'tag:"category:care" AND tag_not:"category:buying-guides"',
  'stories': 'tag_not:"category:buying-guides" AND tag_not:"category:care"',
}

const fields = `id handle title contentHtml excerpt publishedAt tags authorV2 { name } image { url altText } seo { title description }`
export const BLOG_LIST_QUERY = `query Journal($handle: String!, $first: Int, $last: Int, $after: String, $before: String, $query: String) @inContext(country: US, language: EN) {
  blog(handle: $handle) { articles(first: $first, last: $last, after: $after, before: $before, query: $query, sortKey: PUBLISHED_AT, reverse: true) {
    nodes { ${fields} } pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
  } }
}`
export const BLOG_DETAIL_QUERY = `query JournalArticle($handle: String!, $slug: String!) @inContext(country: US, language: EN) {
  blog(handle: $handle) { articleByHandle(handle: $slug) { ${fields} } }
}`
export const BLOG_RELATED_PRODUCTS_QUERY = `query JournalArticleProducts($handle: String!, $slug: String!) @inContext(country: US, language: EN) {
  blog(handle: $handle) { articleByHandle(handle: $slug) {
    relatedProducts: metafield(namespace: "custom", key: "related_products") { references(first: 4) { nodes { ... on Product {
      id handle title featuredImage { url }
      priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } }
    } } } }
  } }
}`
function assertBlog(result: unknown): asserts result is { blog: Record<string, unknown> } {
  if (!result || typeof result !== 'object' || !('blog' in result)) throw new Error('Invalid blog response')
  if (result.blog === null) throw new ShopifyConfigurationError('Configured blog is unavailable')
  if (!result.blog || typeof result.blog !== 'object' || Array.isArray(result.blog)) throw new Error('Invalid blog response')
}
function assertHandle(handle: string) {
  if (typeof handle !== 'string' || !/^[a-z0-9][a-z0-9-]{0,199}$/i.test(handle)) throw new ShopifyConfigurationError('Blog handle is not configured')
}
function validCursor(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 1024 && !/\s/.test(value)
    && ![...value].some(char => char.charCodeAt(0) < 32 || (char.charCodeAt(0) >= 127 && char.charCodeAt(0) <= 159))
}
export async function fetchBlogPage(client: StorefrontGraphqlClient, handle: string, query: BlogQuery, hosts: string[] = []): Promise<BlogPage> {
  assertHandle(handle)
  const result = await client.query<{ blog: { articles: { nodes: ShopifyArticle[]; pageInfo: BlogPage['pageInfo'] } } | null }>(BLOG_LIST_QUERY, {
    handle, first: query.before ? null : 9, last: query.before ? 9 : null,
    after: query.after ?? null, before: query.before ?? null,
    query: query.category ? categoryQueries[query.category] : null,
  }, { timeoutMs: 10_000 })
  assertBlog(result)
  const connection = result.blog.articles
  if (!Array.isArray(connection?.nodes)) throw new Error('Invalid blog response')
  const page = connection.pageInfo
  if (!page || typeof page.hasNextPage !== 'boolean' || typeof page.hasPreviousPage !== 'boolean'
    || ![page.startCursor, page.endCursor].every(cursor => cursor === null || validCursor(cursor))
    || (connection.nodes.length > 0 && (!validCursor(page.startCursor) || !validCursor(page.endCursor)))
    || (page.hasNextPage && !validCursor(page.endCursor)) || (page.hasPreviousPage && !validCursor(page.startCursor))) throw new Error('Invalid blog cursor/pageInfo response')
  return { posts: connection.nodes.map(raw => mapShopifyArticle(raw, hosts, handle)).filter((post): post is JournalPost => post !== null).map(({ id, slug, title, tag, publishedAt, coverImage }) => ({ id, slug, title, tag, publishedAt, coverImage })), pageInfo: connection.pageInfo }
}
export async function fetchBlogPost(client: StorefrontGraphqlClient, handle: string, slug: string, hosts: string[] = []): Promise<JournalPost | null> {
  assertHandle(handle)
  const result = await client.query<{ blog: { articleByHandle: ShopifyArticle | null } | null }>(BLOG_DETAIL_QUERY, { handle, slug }, { timeoutMs: 10_000 })
  assertBlog(result)
  const raw = result.blog.articleByHandle
  if (raw === null) return null
  const post = mapShopifyArticle(raw, hosts, handle)
  if (!post) return null
  try {
    const related = await client.query<{ blog?: { articleByHandle?: Pick<ShopifyArticle, 'relatedProducts'> | null } | null }>(BLOG_RELATED_PRODUCTS_QUERY, { handle, slug }, { timeoutMs: 5000 })
    post.products = mapRelatedProducts(related?.blog?.articleByHandle?.relatedProducts)
  } catch {
    // Optional merchandising metadata must never hide the independently fetched article.
    console.warn('[blog] Related products unavailable; serving article without recommendations')
    post.products = []
  }
  return post
}
