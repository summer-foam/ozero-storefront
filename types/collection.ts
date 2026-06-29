import type { ProductCard } from '~~/types/product'

export type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'newest' | 'best-selling'

export interface CollectionFilters {
  sort: SortKey
  page: number
  minPrice?: number
  maxPrice?: number
  /** Frontend-only filter until GetCategroysProduct exposes an availability param. */
  inStockOnly?: boolean
  /** spec id -> selected value ids */
  specs: Record<string, string[]>
}

export interface CollectionResult {
  products: ProductCard[]
  totalCount: number
  pageCount: number
}
