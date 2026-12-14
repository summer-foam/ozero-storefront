import { describe, it, expect } from 'vitest'
import { findVariant, resolvePrice, resolveOriginalPrice, isVariantAvailable, isColorAvailable, isSizeAvailable, isSizeAvailableForColor } from '../../../utils/variant'
import type { ProductDetail, ProductVariant } from '../../../types/product'

const variants: ProductVariant[] = [
  { skuId: 'sku-bk-m', colorId: 'black', sizeId: 'm', price: 380, originalPrice: 480, available: true },
  { skuId: 'sku-bk-l', colorId: 'black', sizeId: 'l', price: 400, available: false },
  { skuId: 'sku-iv-m', colorId: 'ivy', sizeId: 'm', price: 380, available: false },
  { skuId: 'sku-iv-l', colorId: 'ivy', sizeId: 'l', price: 400, available: false },
]

const product = { price: 350, originalPrice: 420, variants } as ProductDetail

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

describe('resolveOriginalPrice', () => {
  it('returns the variant original price when the matched variant has one', () => {
    expect(resolveOriginalPrice(product, 'black', 'm')).toBe(480)
  })
  it('falls back to the product original price when the variant has none', () => {
    expect(resolveOriginalPrice(product, 'black', 'l')).toBe(420)
  })
  it('falls back to the product original price when no variant matches', () => {
    expect(resolveOriginalPrice(product, 'grey', 's')).toBe(420)
  })
  it('returns undefined when neither variant nor product has an original price', () => {
    const noOriginal = { price: 350, variants } as ProductDetail
    expect(resolveOriginalPrice(noOriginal, 'ivy', 'm')).toBeUndefined()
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

describe('isColorAvailable', () => {
  it('is true when at least one size is in stock', () => {
    expect(isColorAvailable(variants, 'black')).toBe(true)
  })
  it('is false when every size is sold out', () => {
    expect(isColorAvailable(variants, 'ivy')).toBe(false)
  })
  it('is true when the product has no variants', () => {
    expect(isColorAvailable([], 'black')).toBe(true)
  })
})

describe('isSizeAvailableForColor', () => {
  it('is true for an in-stock colour+size combo', () => {
    expect(isSizeAvailableForColor(variants, 'black', 'm')).toBe(true)
  })
  it('is false for a sold-out colour+size combo', () => {
    expect(isSizeAvailableForColor(variants, 'black', 'l')).toBe(false)
  })
  it('is false when the combo has no variant', () => {
    expect(isSizeAvailableForColor(variants, 'black', 's')).toBe(false)
  })
  it('is true when the product has no variants', () => {
    expect(isSizeAvailableForColor([], 'black', 's')).toBe(true)
  })
})

describe('isSizeAvailable', () => {
  it('checks all colours and treats products without variant data as selectable', () => {
    expect(isSizeAvailable([...variants].reverse(), 'm')).toBe(true)
    expect(isSizeAvailable(variants, 'l')).toBe(false)
    expect(isSizeAvailable(variants, 'xl')).toBe(false)
    expect(isSizeAvailable([], 'xl')).toBe(true)
  })
})
