import { mapProductCard, type RawProduct } from '~~/services/adapters/product.adapter'
import type { CollectionResult } from '~~/types/collection'

export interface RawCollectionResponse {
  redisProductModels?: RawProduct[] | null
  totalCount?: number
  pageCount?: number
  success?: boolean
}

export function mapCollectionResult(raw?: RawCollectionResponse): CollectionResult {
  return {
    products: (raw?.redisProductModels ?? []).map(mapProductCard),
    totalCount: typeof raw?.totalCount === 'number' ? raw.totalCount : 0,
    pageCount: typeof raw?.pageCount === 'number' ? raw.pageCount : 0,
  }
}
