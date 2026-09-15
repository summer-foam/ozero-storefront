import { contextQuery, type ShopifyCatalogContext } from './shopify'
import type { HomeHero, HomeSupportingContent } from '~~/types/cms-section'
import type { Category } from '~~/types/category'
import type { SiteChromeContent } from '~~/types/navigation'

interface ShopifyHomeBannerResponse {
  slides: HomeHero[]
}

interface ShopifyHomeFeaturedCollectionsResponse {
  collections: Category[]
}

export async function getShopifyHomeBanners(context: ShopifyCatalogContext = {}): Promise<HomeHero[]> {
  const response = await $fetch<ShopifyHomeBannerResponse>('/api/shopify/content', {
    method: 'GET',
    query: contextQuery(context),
  })
  return response.slides
}

export async function getShopifyHomeFeaturedCollections(context: ShopifyCatalogContext = {}): Promise<Category[]> {
  const response = await $fetch<ShopifyHomeFeaturedCollectionsResponse>('/api/shopify/featured-collections', {
    method: 'GET',
    query: contextQuery(context),
  })
  return response.collections
}

export async function getShopifyHomeSupportingContent(context: ShopifyCatalogContext = {}): Promise<HomeSupportingContent> {
  return $fetch<HomeSupportingContent>('/api/shopify/home-sections', {
    method: 'GET',
    query: contextQuery(context),
  })
}

export async function getShopifySiteChrome(context: ShopifyCatalogContext = {}): Promise<SiteChromeContent> {
  return $fetch<SiteChromeContent>('/api/shopify/site-chrome', {
    method: 'GET',
    query: contextQuery(context),
  })
}
