import { describe, it, expect } from 'vitest'
import { findVariant, resolvePrice, isVariantAvailable } from '../../../utils/variant'
import type { ProductDetail, ProductVariant } from '../../../types/product'

const variants: ProductVariant[] = [
  { skuId: 'sku-bk-m', colorId: 'black', sizeId: 'm', price: 380, available: true },
  { skuId: 'sku-bk-l', colorId: 'black', sizeId: 'l', price: 400, available: false },
]

const product = { price: 350, variants } as ProductDetail

describe('findVariant', () => {
  it('returns the matching variant', () => {
    expect(findVariant(variants, 'black', 'm')?.skuId).toBe('sku-bk-m')
  })
  it('returns undefined when no match', () => {
    expect(findVariant(variants, 'grey', 'm')).toBeUndefined()
  })
})

describe('resolvePrice', () => {
  it('uses the variant price when matched', () => {
    expect(resolvePrice(product, 'black', 'l')).toBe(400)
  })
  it('falls back to base price when unmatched', () => {
    expect(resolvePrice(product, 'grey', 's')).toBe(350)
  })
})

describe('isVariantAvailable', () => {
  it('is true for an available variant', () => {
    expect(isVariantAvailable(variants, 'black', 'm')).toBe(true)
  })
  it('is false for an unavailable variant', () => {
    expect(isVariantAvailable(variants, 'black', 'l')).toBe(false)
  })
  it('is false when no variant matches', () => {
    expect(isVariantAvailable(variants, 'grey', 'm')).toBe(false)
  })
})
