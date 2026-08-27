import type { BlogPostSummary } from '~~/types/blog'
import type { ProductCard } from '~~/types/product'

export interface SearchDiscovery {
  words: string[]
  products: ProductCard[]
}

export interface SearchResult {
  products: ProductCard[]
  blogPosts: BlogPostSummary[]
  totalCount: number
  pageCount: number
  eventId?: string
}
