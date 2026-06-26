import type { ProductCard } from '~~/types/product'

export type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'newest' | 'best-selling'

export interface CollectionFilters {
  sort: SortKey
  page: number
  minPrice?: number
  maxPrice?: number
  /** spec id -> selected value ids */
  specs: Record<string, string[]>
}

export interface CollectionResult {
  products: ProductCard[]
  totalCount: number
  pageCount: number
}
