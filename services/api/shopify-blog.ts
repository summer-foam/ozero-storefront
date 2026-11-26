import { contextQuery, type ShopifyCatalogContext } from './shopify'
import type { BlogProvider } from '~~/services/providers/blog-provider'
import type { BlogPost, BlogPostSummary } from '~~/types/blog'

export interface ShopifyBlogListResponse {
  posts: BlogPostSummary[]
  pageInfo: {
    hasNextPage: boolean
    endCursor?: string | null
  }
}

export async function getShopifyBlogPosts(
  options: { first?: number; after?: string | null } = {},
  context: ShopifyCatalogContext = {},
): Promise<ShopifyBlogListResponse> {
  return $fetch<ShopifyBlogListResponse>('/api/shopify/blog', {
    method: 'GET',
    query: {
      ...contextQuery(context),
      ...(options.first != null ? { first: options.first } : {}),
      ...(options.after ? { after: options.after } : {}),
    },
  })
}

export async function getShopifyBlogPost(
  slug: string,
  context: ShopifyCatalogContext = {},
): Promise<BlogPost> {
  const response = await $fetch<{ post: BlogPost }>('/api/shopify/blog', {
    method: 'GET',
    query: {
      ...contextQuery(context),
      slug,
    },
  })
  return response.post
}

export function createShopifyBlogProvider(context: ShopifyCatalogContext = {}): BlogProvider {
  return {
    async getPosts(params: Record<string, unknown> = {}) {
      const first = typeof params.first === 'number' ? params.first : undefined
      const after = typeof params.after === 'string' ? params.after : undefined
      const result = await getShopifyBlogPosts({ first, after }, context)
      return result.posts
    },
    getPostDetail(slug: string) {
      return getShopifyBlogPost(slug, context)
    },
  }
}
