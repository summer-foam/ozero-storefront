import type { HomeEditorial, HomeHero, HomeTrustItem } from '~~/types/cms-section'
import type { ProductCard, BestSeller } from '~~/types/product'
import type { Category } from '~~/types/category'
import { mapShopifyCollectionToCategory } from '~~/services/adapters/shopify-collection.adapter'
import {
  getShopifyBestSellers,
  getShopifyCollectionProducts,
  getShopifyCollections,
  getShopifyProducts,
} from '~~/services/api/shopify'
import {
  getShopifyHomeBanners,
  getShopifyHomeFeaturedCollections,
  getShopifyHomeSupportingContent,
} from '~~/services/api/shopify-content'
import { getHomeContentFallback } from '~~/services/mock/home-content.mock'
import { getOnlyAtOzero } from '~~/services/mock/home-api.mock'

/**
 * Loads everything the homepage renders from the data layer: hero slides + product
 * grid from the Home endpoint and the category tiles from the Category endpoint.
 * Both run through adapters, so pages/components never see backend fields.
 */
export async function useHomePage() {
  const storefront = useStorefrontMarket()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const contentFallback = getHomeContentFallback()
  const { data, pending, error, refresh } = await useAsyncData(() => storefront.cacheKey('home-page'), async () => {
    if (!useMock) {
      const context = {
        country: storefront.countryCode.value,
        language: storefront.language.value,
      }
      const categories = getShopifyHomeFeaturedCollections(context)
        .catch(() => [] as Category[])
        .then(async (featuredCollections) => {
          if (featuredCollections.length) return featuredCollections
          const collectionList = await getShopifyCollections({ first: 12 }, context)
            .then(result => result.collections.map(mapShopifyCollectionToCategory))
            .catch(() => [] as Category[])
          return collectionList
        })
      const [hero, bestSellers, onlyAtOzero, newArrivals, featuredCategories, supportingContent] = await Promise.all([
        getShopifyHomeBanners(context).then(
          slides => ({ slides, unavailable: false }),
          () => ({ slides: [] as HomeHero[], unavailable: true }),
        ),
        getShopifyBestSellers({ first: 8 }, context)
          .then(result => result.products)
          .catch(() => [] as BestSeller[]),
        getShopifyCollectionProducts('only-at-ozero', { first: 8 }, context)
          .then(result => result?.products ?? [])
          .catch(() => [] as BestSeller[]),
        getShopifyProducts({ first: 8, sortKey: 'CREATED_AT', reverse: true }, context)
          .then(result => result.products)
          .catch(() => [] as ProductCard[]),
        categories,
        getShopifyHomeSupportingContent(context).catch(() => null),
      ])
      return {
        slides: hero.slides,
        heroUnavailable: hero.unavailable,
        products: bestSellers,
        categories: featuredCategories,
        bestSellers,
        onlyAtOzero,
        newArrivals,
        editorial: supportingContent?.editorial ?? contentFallback.editorial,
        trustItems: supportingContent?.trustItems.length
          ? supportingContent.trustItems
          : contentFallback.trustItems,
      }
    }

    const [home, categories, bestSellers, onlyAtOzero, newArrivals] = await Promise.all([
      getHomeData(),
      getCategories(),
      getBestSellers(),
      getOnlyAtOzero(),
      getNewArrivals()
    ])
    const mapped = mapHomeData(home)
    return {
      slides: mapped.slides,
      heroUnavailable: false,
      products: mapped.products,
      categories: categories.map(mapCategory),
      bestSellers: bestSellers.map(mapBestSeller),
      onlyAtOzero: onlyAtOzero.map(mapBestSeller),
      newArrivals: newArrivals.map(mapProductCard),
      editorial: contentFallback.editorial,
      trustItems: contentFallback.trustItems,
    }
  }, { watch: [storefront.market] })

  const heroSlides = computed<HomeHero[]>(() => data.value?.slides ?? [])
  const heroUnavailable = computed(() => data.value?.heroUnavailable ?? false)
  const products = computed<ProductCard[]>(() => data.value?.products ?? [])
  const categories = computed<Category[]>(() => data.value?.categories ?? [])
  const bestSellers = computed<BestSeller[]>(() => data.value?.bestSellers ?? [])
  const onlyAtOzero = computed<BestSeller[]>(() => data.value?.onlyAtOzero ?? [])
  const newArrivals = computed<ProductCard[]>(() => data.value?.newArrivals ?? [])
  const editorial = computed<HomeEditorial>(() => data.value?.editorial ?? contentFallback.editorial)
  const trustItems = computed<HomeTrustItem[]>(() => data.value?.trustItems ?? contentFallback.trustItems)

  return { heroSlides, heroUnavailable, products, categories, bestSellers, onlyAtOzero, newArrivals, editorial, trustItems, pending, error, refresh }
}
