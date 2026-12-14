import type { ProductDetail, ProductVariant } from '~~/types/product'

export function findVariant(
  variants: ProductVariant[],
  colorId: string,
  sizeId: string
): ProductVariant | undefined {
  return variants.find(v => v.colorId === colorId && v.sizeId === sizeId)
}

export function resolvePrice(product: ProductDetail, colorId: string, sizeId: string): number {
  return findVariant(product.variants, colorId, sizeId)?.price ?? product.price
}

/** Pre-discount list price for the current selection: the variant's own
 *  original price, falling back to the product-level (default-SKU) original
 *  price. Undefined when no discount applies. */
export function resolveOriginalPrice(
  product: ProductDetail,
  colorId: string,
  sizeId: string,
): number | undefined {
  return findVariant(product.variants, colorId, sizeId)?.originalPrice ?? product.originalPrice
}

export function isVariantAvailable(
  variants: ProductVariant[],
  colorId: string,
  sizeId: string
): boolean {
  return findVariant(variants, colorId, sizeId)?.available ?? false
}

/** A colour is available when the product has no variants, or at least one of
 *  its size variants is in stock. A fully sold-out colour returns false. */
export function isColorAvailable(variants: ProductVariant[], colorId: string): boolean {
  if (!variants.length) return true
  return variants.some(v => v.colorId === colorId && v.available)
}

export function isSizeAvailable(variants: ProductVariant[], sizeId: string): boolean {
  if (!variants.length) return true
  return variants.some(v => v.sizeId === sizeId && v.available)
}

/** A size is available for a colour when the product has no variants, or the
 *  matching colour+size variant is in stock. */
export function isSizeAvailableForColor(
  variants: ProductVariant[],
  colorId: string,
  sizeId: string
): boolean {
  if (!variants.length) return true
  return findVariant(variants, colorId, sizeId)?.available ?? false
}
