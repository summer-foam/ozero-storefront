import type { ProductDetail } from '~~/types/product'

type GalleryProduct = Pick<ProductDetail, 'image' | 'images' | 'detailImages' | 'galleryImagesByColor'>

export function productGalleryImages(product: GalleryProduct | null | undefined, color: string, selectedImage: string): string[] {
  if (!product) return []
  const images = (color ? product.galleryImagesByColor?.[color] : undefined) ?? product.images ?? []
  const primary = color ? selectedImage : product.image
  const isDetail = product.detailImages?.some(image => image.url === primary)
  return [...new Set(primary && !isDetail ? [primary, ...images] : images)]
}
