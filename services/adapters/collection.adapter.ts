import { mapProductCard, type RawProduct } from '~~/services/adapters/product.adapter'
import type { CollectionResult } from '~~/types/collection'
import type { RawBanner } from '~~/services/adapters/home.adapter'

export interface RawCollectionResponse {
  redisProductModels?: RawProduct[] | null
  totalCount?: number
  pageCount?: number
  success?: boolean
  adsVMs?: RawBanner[] | null
}

export function mapCollectionResult(raw?: RawCollectionResponse): CollectionResult {
  const banner = raw?.adsVMs?.find(item => item?.image)?.image
  return {
    products: (raw?.redisProductModels ?? []).map(mapProductCard),
    totalCount: typeof raw?.totalCount === 'number' ? raw.totalCount : 0,
    pageCount: typeof raw?.pageCount === 'number' ? raw.pageCount : 0,
    ...(banner ? { banner: String(banner) } : {}),
  }
}
