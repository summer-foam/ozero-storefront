import { fetchRawProduct, fetchRawRelatedProducts } from '~~/services/mock/product.mock'
import { mapProductCard, mapProductDetail } from '~~/services/adapters/product.adapter'
import type { ProductCard, ProductDetail } from '~~/types/product'

export function useProductDetail() {
  // TODO(backend): 后端切换点 —— 把 fetchRawProduct 换成 services/api/product.ts 的 getProductDetail
  async function fetchBySlug(slug: string): Promise<ProductDetail | null> {
    const raw = fetchRawProduct(slug)
    return raw ? mapProductDetail(raw) : null
  }

  async function fetchRelated(): Promise<ProductCard[]> {
    return fetchRawRelatedProducts().map(mapProductCard)
  }

  return { fetchBySlug, fetchRelated }
}
