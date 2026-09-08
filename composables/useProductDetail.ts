import { getShopifyProductByHandle, getShopifyProductRecommendations } from '~~/services/api/shopify'
import { mapProductDetail } from '~~/services/adapters/product.adapter'
import { fetchRawProduct, fetchRawRelatedProducts } from '~~/services/mock/product.mock'
import type { ProductCard, ProductDetail, ProductVideoPage } from '~~/types/product'

function useMockApi(): boolean {
  return Boolean(useRuntimeConfig().public.useMock)
}

export function useProductDetail() {
  let liveRelated: ProductCard[] = []
  let liveProductId = ''
  const storefront = useStorefrontMarket()

  async function fetchBySlug(slug: string): Promise<ProductDetail | null> {
    if (useMockApi()) {
      const raw = fetchRawProduct(slug)
      if (!raw || raw.id == null) return null
      return mapProductDetail(raw)
    }

    liveRelated = []
    liveProductId = ''
    const response = await getShopifyProductByHandle(slug, {
      country: storefront.countryCode.value,
      language: storefront.language.value,
    })
    liveProductId = response.product?.id ?? ''
    return response.product
  }

  async function fetchRelated(): Promise<ProductCard[]> {
    if (!useMockApi()) {
      if (!liveProductId) return []
      return getShopifyProductRecommendations(liveProductId, {
        country: storefront.countryCode.value,
        language: storefront.language.value,
      })
    }
    return fetchRawRelatedProducts().map(mapProductCard)
  }

  async function fetchVideos(
    _productId: string | number,
    pageIndex = 1,
    pageSize = 20,
  ): Promise<ProductVideoPage> {
    void pageIndex
    void pageSize
    return { videos: [], pageCount: 0, totalCount: 0, hasMore: false }
  }

  return { fetchBySlug, fetchRelated, fetchVideos }
}
