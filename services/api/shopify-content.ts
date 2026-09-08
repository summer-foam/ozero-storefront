import type { HomeHero, HomeSupportingContent } from '~~/types/cms-section'
import type { Category } from '~~/types/category'
import type { SiteChromeContent } from '~~/types/navigation'

interface ShopifyHomeBannerResponse {
  slides: HomeHero[]
}

interface ShopifyHomeFeaturedCollectionsResponse {
  collections: Category[]
}

export async function getShopifyHomeBanners(): Promise<HomeHero[]> {
  const response = await $fetch<ShopifyHomeBannerResponse>('/api/shopify/content', {
    method: 'GET',
  })
  return response.slides
}

export async function getShopifyHomeFeaturedCollections(): Promise<Category[]> {
  const response = await $fetch<ShopifyHomeFeaturedCollectionsResponse>('/api/shopify/featured-collections', {
    method: 'GET',
  })
  return response.collections
}

export async function getShopifyHomeSupportingContent(): Promise<HomeSupportingContent> {
  return $fetch<HomeSupportingContent>('/api/shopify/home-sections', {
    method: 'GET',
  })
}

export async function getShopifySiteChrome(): Promise<SiteChromeContent> {
  return $fetch<SiteChromeContent>('/api/shopify/site-chrome', {
    method: 'GET',
  })
}
