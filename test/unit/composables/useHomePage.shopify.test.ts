// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { HomeHero } from '~~/types/cms-section'
import { useHomePage } from '../../../composables/useHomePage'

const shopifyMocks = vi.hoisted(() => ({
  getHomeBanners: vi.fn<() => Promise<HomeHero[]>>(),
  getFeaturedCollections: vi.fn(),
  getSupportingContent: vi.fn(),
  getProducts: vi.fn(),
  getCollections: vi.fn(),
}))

mockNuxtImport('useRuntimeConfig', () => () => ({
  app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' },
  public: {
    useMock: false,
    defaultCurrency: 'USD',
    siteUrl: 'https://www.ozero.com',
    'seo-utils': {
      canonicalQueryWhitelist: [],
      canonicalLowercase: true,
      tagPriority: 'low',
      separator: '',
      titleSeparator: '',
    },
  },
}))

vi.mock('~~/services/api/shopify-content', () => ({
  getShopifyHomeBanners: shopifyMocks.getHomeBanners,
  getShopifyHomeFeaturedCollections: shopifyMocks.getFeaturedCollections,
  getShopifyHomeSupportingContent: shopifyMocks.getSupportingContent,
}))

vi.mock('~~/services/api/shopify', async (importOriginal) => {
  const original = await importOriginal<typeof import('~~/services/api/shopify')>()
  return {
    ...original,
    getShopifyProducts: shopifyMocks.getProducts,
    getShopifyCollections: shopifyMocks.getCollections,
  }
})

const banner: HomeHero = {
  eyebrow: 'New Season',
  title: 'Engineered for every element',
  subtitle: 'Protection, grip, and precision.',
  imageSrc: 'https://cdn.shopify.com/banner.jpg',
  primaryCta: { label: 'Shop now', to: '/collections/new-arrivals' },
  secondaryCta: { label: 'Our story', to: '/about' },
}

describe('useHomePage with Shopify', () => {
  beforeEach(async () => {
    shopifyMocks.getHomeBanners.mockReset().mockResolvedValue([banner])
    shopifyMocks.getFeaturedCollections.mockReset().mockResolvedValue([])
    shopifyMocks.getSupportingContent.mockReset().mockResolvedValue({
      editorial: {
        eyebrow: 'Shopify editorial',
        title: 'Made for every element',
        body: 'Shopify-managed body.',
        imageSrc: 'https://cdn.shopify.com/editorial.jpg',
        imageAlt: 'Gloves outdoors',
        cta: { label: 'Read more', to: '/about', ariaLabel: 'Read more' },
      },
      trustItems: [{ id: 'shipping', text: 'Shopify shipping', icon: 'i-lucide-truck' }],
    })
    shopifyMocks.getProducts.mockReset()
      .mockResolvedValueOnce({ products: [], pageInfo: {} })
      .mockResolvedValueOnce({ products: [], pageInfo: {} })
    shopifyMocks.getCollections.mockReset().mockResolvedValue({ collections: [], pageInfo: {} })
    await clearNuxtData('home-page:en-US:USD')
  })

  it('exposes Shopify metaobject banners in real API mode', async () => {
    const page = await useHomePage()

    expect(page.heroSlides.value).toEqual([banner])
    expect(page.heroUnavailable.value).toBe(false)
  })

  it('keeps the rest of the homepage available when banner loading fails', async () => {
    shopifyMocks.getHomeBanners.mockRejectedValue(new Error('Shopify content unavailable'))
    await clearNuxtData('home-page:en-US:USD')

    const page = await useHomePage()

    expect(page.heroSlides.value).toEqual([])
    expect(page.heroUnavailable.value).toBe(true)
    expect(page.error.value).toBeUndefined()
  })

  it('uses configured Shopify featured collections on the homepage', async () => {
    const featured = [{
      id: 'gid://shopify/Collection/1',
      slug: 'winter-gloves',
      title: 'Winter Gloves',
      image: 'https://cdn.shopify.com/winter.jpg',
    }]
    shopifyMocks.getFeaturedCollections.mockResolvedValue(featured)
    shopifyMocks.getCollections.mockResolvedValue({
      collections: [{ id: 'fallback', handle: 'all', title: 'All products' }],
      pageInfo: {},
    })
    await clearNuxtData('home-page:en-US:USD')

    const page = await useHomePage()

    expect(page.categories.value).toEqual(featured)
  })

  it('falls back to the current collection list when featured content is unavailable', async () => {
    shopifyMocks.getFeaturedCollections.mockRejectedValue(new Error('Shopify content unavailable'))
    shopifyMocks.getCollections.mockResolvedValue({
      collections: [{ id: 'fallback', handle: 'winter-gloves', title: 'Winter Gloves' }],
      pageInfo: {},
    })
    await clearNuxtData('home-page:en-US:USD')

    const page = await useHomePage()

    expect(page.categories.value).toEqual([{
      id: 'fallback',
      slug: 'winter-gloves',
      title: 'Winter Gloves',
      description: undefined,
      image: undefined,
    }])
    expect(page.error.value).toBeUndefined()
  })

  it('uses local catalog fixtures when Shopify catalog requests fail', async () => {
    shopifyMocks.getFeaturedCollections.mockRejectedValue(new Error('Shopify content unavailable'))
    shopifyMocks.getProducts.mockReset().mockRejectedValue(new Error('Shopify catalog unavailable'))
    shopifyMocks.getCollections.mockRejectedValue(new Error('Shopify catalog unavailable'))
    await clearNuxtData('home-page:en-US:USD')

    const page = await useHomePage()

    expect(page.bestSellers.value.length).toBeGreaterThan(0)
    expect(page.newArrivals.value.length).toBeGreaterThan(0)
    expect(page.categories.value.map(category => category.slug)).toEqual([
      'winter-gloves',
      'sport',
      'accessories',
      'work',
    ])
    expect(page.error.value).toBeUndefined()
  })

  it('uses local catalog fixtures when Shopify catalog responses are empty', async () => {
    await clearNuxtData('home-page:en-US:USD')

    const page = await useHomePage()

    expect(page.bestSellers.value.length).toBeGreaterThan(0)
    expect(page.newArrivals.value.length).toBeGreaterThan(0)
    expect(page.categories.value.map(category => category.slug)).toEqual([
      'winter-gloves',
      'sport',
      'accessories',
      'work',
    ])
  })

  it('exposes Shopify editorial and trust content in real API mode', async () => {
    const page = await useHomePage()

    expect(page.editorial.value.title).toBe('Made for every element')
    expect(page.trustItems.value).toEqual([
      { id: 'shipping', text: 'Shopify shipping', icon: 'i-lucide-truck' },
    ])
  })

  it('falls back to the existing English editorial and trust content when Shopify content is empty', async () => {
    shopifyMocks.getSupportingContent.mockResolvedValue({ editorial: null, trustItems: [] })
    await clearNuxtData('home-page:en-US:USD')

    const page = await useHomePage()

    expect(page.editorial.value.title).toBe('Grip the World.\nFeel Everything.')
    expect(page.trustItems.value.map(item => item.text)).toEqual([
      'Free Shipping on orders USD 100+',
      'Free Returns',
      '4.8 from 3,200+ reviews',
    ])
  })

  it('falls back to the existing English editorial and trust content when Shopify content fails', async () => {
    shopifyMocks.getSupportingContent.mockRejectedValue(new Error('Shopify content unavailable'))
    await clearNuxtData('home-page:en-US:USD')

    const page = await useHomePage()

    expect(page.editorial.value.imageSrc).toContain('images.unsplash.com')
    expect(page.trustItems.value).toHaveLength(3)
    expect(page.error.value).toBeUndefined()
  })
})
