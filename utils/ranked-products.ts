import type { RawProduct } from '~~/services/adapters/product.adapter'
import type { ShopifyProductListOptions } from '~~/services/api/shopify'

export type RankedProductKind = 'best-sellers' | 'new-arrivals' | 'only-at-ozero'

export function rankedProductRequest(kind: Exclude<RankedProductKind, 'only-at-ozero'>): Pick<ShopifyProductListOptions, 'sortKey' | 'reverse'> {
  return kind === 'best-sellers'
    ? { sortKey: 'BEST_SELLING' }
    : { sortKey: 'CREATED_AT', reverse: true }
}

export function orderMockRankedProducts(kind: RankedProductKind, products: RawProduct[]): RawProduct[] {
  const ordered = [...products]
  if (kind !== 'new-arrivals') return ordered

  const timestamps = ordered.map(product => Date.parse(String(product.createDate ?? '')))
  if (timestamps.some(timestamp => !Number.isFinite(timestamp))) return ordered

  return ordered.sort((a, b) => Date.parse(String(b.createDate)) - Date.parse(String(a.createDate)))
}
