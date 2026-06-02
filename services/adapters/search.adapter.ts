import type { SearchResult } from '~~/types/search'

export function mapSearchResult(raw: any): SearchResult {
  return {
    products: Array.isArray(raw?.products) ? raw.products : [],
    posts: Array.isArray(raw?.posts) ? raw.posts : []
  }
}
