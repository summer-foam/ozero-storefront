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

export function isVariantAvailable(
  variants: ProductVariant[],
  colorId: string,
  sizeId: string
): boolean {
  return findVariant(variants, colorId, sizeId)?.available ?? false
}
