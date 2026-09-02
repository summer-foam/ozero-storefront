import { getProductDetail, getProductVideos } from '~~/services/api/product'
import { mapProductCard, mapProductDetail } from '~~/services/adapters/product.adapter'
import { mapProductVideosPage } from '~~/services/adapters/video.adapter'
import { fetchRawProduct, fetchRawRelatedProducts } from '~~/services/mock/product.mock'
import type { ProductCard, ProductDetail, ProductVideoPage } from '~~/types/product'

function useMockApi(): boolean {
  return Boolean(useRuntimeConfig().public.useMock)
}

export function useProductDetail() {
  let liveRelated: ProductCard[] = []

  async function fetchBySlug(slug: string): Promise<ProductDetail | null> {
    const raw = useMockApi()
      ? fetchRawProduct(slug)
      : await getProductDetail({ keyName: slug })
    if (!raw || raw.id == null) return null

    liveRelated = useMockApi()
      ? []
      : [...(raw.products ?? []), ...(raw.productModels ?? [])].map(mapProductCard)

    const product = mapProductDetail(raw)
    if (!useMockApi() && !product.videos.length && product.id) {
      try {
        product.videos = (await fetchVideos(product.id)).videos
      } catch {
        // Video content is optional; do not make an otherwise valid PDP fail.
      }
    }
    return product
  }

  async function fetchRelated(): Promise<ProductCard[]> {
    if (!useMockApi()) return liveRelated
    return fetchRawRelatedProducts().map(mapProductCard)
  }

  async function fetchVideos(
    productId: string | number,
    pageIndex = 1,
    pageSize = 20,
  ): Promise<ProductVideoPage> {
    if (useMockApi()) {
      return { videos: [], pageCount: 0, totalCount: 0, hasMore: false }
    }
    const raw = await getProductVideos({ productId, pageIndex, pageSize })
    return mapProductVideosPage(raw)
  }

  return { fetchBySlug, fetchRelated, fetchVideos }
}
