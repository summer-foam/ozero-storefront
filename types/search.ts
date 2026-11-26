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

export interface PredictiveSearchSegment {
  text: string
  highlight: boolean
}

export interface PredictiveSearchQuerySuggestion {
  text: string
  segments: PredictiveSearchSegment[]
}

export interface PredictiveSearchCollection {
  id: string
  handle: string
  title: string
  image: string
}

export interface PredictiveSearchArticle {
  id: string
  handle: string
  title: string
  image: string
  publishedAt?: string
}

export interface PredictiveSearchResult {
  query: string
  queries: PredictiveSearchQuerySuggestion[]
  products: ProductCard[]
  collections: PredictiveSearchCollection[]
  articles: PredictiveSearchArticle[]
}
