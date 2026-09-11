import { getShopifyProductByHandle, getShopifyProductById, getShopifyProductRecommendations } from '~~/services/api/shopify'
import { mapProductDetail } from '~~/services/adapters/product.adapter'
import { fetchRawProduct, fetchRawRelatedProducts, listProductSlugs } from '~~/services/mock/product.mock'
import type { ProductCard, ProductDetail, ProductVideoPage } from '~~/types/product'

function useMockApi(): boolean {
  return Boolean(useRuntimeConfig().public.useMock)
}

export function useProductDetail() {
  let loadedProduct: ProductDetail | null = null
  let liveProductId = ''
  let requestGeneration = 0
  const storefront = useStorefrontMarket()

  async function fetchBySlug(slug: string): Promise<ProductDetail | null> {
    const generation = ++requestGeneration
    loadedProduct = null
    liveProductId = ''
    if (useMockApi()) {
      const raw = fetchRawProduct(slug)
      if (!raw || raw.id == null) return null
      loadedProduct = mapProductDetail(raw)
      return loadedProduct
    }

    const response = await getShopifyProductByHandle(slug, {
      country: storefront.countryCode.value,
      language: storefront.language.value,
    })
    // Nuxt can discard a stale response, but side effects inside this handler still run.
    if (generation === requestGeneration) {
      liveProductId = response.product?.id ?? ''
      loadedProduct = response.product
    }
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
    productId: string | number,
    pageIndex = 1,
    pageSize = 20,
  ): Promise<ProductVideoPage> {
    if (!Number.isInteger(pageIndex) || pageIndex < 1 || !Number.isInteger(pageSize) || pageSize < 1) {
      throw new RangeError('Video pageIndex and pageSize must be positive integers')
    }
    const videos = loadedProduct?.id === String(productId) ? loadedProduct.videos : []
    const totalCount = videos.length
    const pageCount = Math.ceil(totalCount / pageSize)
    return {
      videos: videos.slice((pageIndex - 1) * pageSize, pageIndex * pageSize),
      pageCount,
      totalCount,
      hasMore: pageIndex < pageCount,
    }
  }

  async function fetchById(productId: string): Promise<ProductDetail | null> {
    if (useMockApi()) {
      return listProductSlugs().map(slug => mapProductDetail(fetchRawProduct(slug)!)).find(product => product.id === productId) ?? null
    }
    return (await getShopifyProductById(productId, {
      country: storefront.countryCode.value, language: storefront.language.value,
    })).product
  }

  return { fetchBySlug, fetchById, fetchRelated, fetchVideos }
}
