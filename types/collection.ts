import type { ProductCard } from '~~/types/product'

export type SortKey = 'featured' | 'best-selling' | 'newest'

export interface CollectionFilters {
  sort: SortKey
  page: number
  minPrice?: number
  maxPrice?: number
  /** Shopify available-for-sale filter; the mock backend filters locally. */
  inStockOnly?: boolean
  /** spec id -> selected value ids */
  specs: Record<string, string[]>
}

export interface CollectionResult {
  products: ProductCard[]
  totalCount: number
  pageCount: number
  banner?: string
}
