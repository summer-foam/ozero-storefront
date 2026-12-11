import { describe, expect, it } from 'vitest'
import type { RawProduct } from '../../../services/adapters/product.adapter'
import { orderMockRankedProducts, rankedProductRequest } from '../../../utils/ranked-products'

const products: RawProduct[] = [
  { id: 'older', createDate: '2026-01-02T00:00:00Z' },
  { id: 'newest', createDate: '2026-03-04T00:00:00Z' },
  { id: 'middle', createDate: '2026-02-03T00:00:00Z' },
]

describe('ranked product helpers', () => {
  it('requests Shopify best sellers in their authoritative ranking order', () => {
    expect(rankedProductRequest('best-sellers')).toEqual({ sortKey: 'BEST_SELLING' })
  })

  it('requests Shopify new arrivals by newest creation time', () => {
    expect(rankedProductRequest('new-arrivals')).toEqual({ sortKey: 'CREATED_AT', reverse: true })
  })

  it('sorts mock new arrivals only when every product has a reliable date', () => {
    expect(orderMockRankedProducts('new-arrivals', products).map(product => product.id))
      .toEqual(['newest', 'middle', 'older'])
    expect(products.map(product => product.id)).toEqual(['older', 'newest', 'middle'])
  })

  it('preserves source order when any mock arrival date is missing or invalid', () => {
    const incomplete = [products[0]!, { id: 'unknown' }, products[1]!]
    const invalid = [products[0]!, { id: 'invalid', createDate: 'not-a-date' }, products[1]!]

    expect(orderMockRankedProducts('new-arrivals', incomplete).map(product => product.id))
      .toEqual(['older', 'unknown', 'newest'])
    expect(orderMockRankedProducts('new-arrivals', invalid).map(product => product.id))
      .toEqual(['older', 'invalid', 'newest'])
  })

  it.each(['best-sellers', 'only-at-ozero'] as const)('preserves collection order for %s', (kind) => {
    expect(orderMockRankedProducts(kind, products).map(product => product.id))
      .toEqual(['older', 'newest', 'middle'])
  })
})
