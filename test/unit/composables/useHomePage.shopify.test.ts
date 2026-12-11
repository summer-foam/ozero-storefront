// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HomeHero } from '~~/types/cms-section'
import type { ProductCard } from '~~/types/product'
import { useHomePage } from '../../../composables/useHomePage'

const shopifyMocks = vi.hoisted(() => ({
  getHomeBanners: vi.fn<() => Promise<HomeHero[]>>(),
  getFeaturedCollections: vi.fn(),
  getSupportingContent: vi.fn(),
  getProducts: vi.fn(),
  getRanking: vi.fn(),
  getCollectionProducts: vi.fn(),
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

const bestSeller: ProductCard = {
  id: 'gid://shopify/Product/1', slug: 'shopify-best-seller', title: 'Shopify Best Seller',
  image: 'https://cdn.shopify.com/best-seller.jpg', price: 39, currency: 'USD', available: true,
}
const newArrival: ProductCard = {
  id: 'gid://shopify/Product/2', slug: 'shopify-new-arrival', title: 'Shopify New Arrival',
  image: 'https://cdn.shopify.com/new-arrival.jpg', price: 49, currency: 'USD', available: true,
}
const lastPage = { hasNextPage: false, hasPreviousPage: false }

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
    shopifyMocks.getProducts.mockReset().mockResolvedValue({ products: [], pageInfo: lastPage })
    shopifyMocks.getRanking.mockReset().mockResolvedValue({ collection: null })
    shopifyMocks.getCollectionProducts.mockReset().mockResolvedValue({ collection: null })
    vi.stubGlobal('$fetch', vi.fn((url, { query }) => {
      if (url === '/api/shopify/blog') return Promise.resolve({ posts: [], pageInfo: lastPage })
      if (query.operation === 'collection-products') return shopifyMocks.getCollectionProducts(query)
      return query.operation === 'best-sellers'
        ? shopifyMocks.getRanking(query)
        : shopifyMocks.getProducts(query)
    }))
    shopifyMocks.getCollections.mockReset().mockResolvedValue({ collections: [], pageInfo: {} })
    await clearNuxtData()
  })

  it('loads the exclusive collection in the current market', async () => {
    shopifyMocks.getCollectionProducts.mockResolvedValue({ collection: { products: [newArrival], pageInfo: lastPage } })

    const page = await useHomePage()
    await expect.poll(() => page.onlyAtOzero.value).toEqual([newArrival])
    expect(shopifyMocks.getCollectionProducts).toHaveBeenCalledWith({
      operation: 'collection-products', handle: 'only-at-ozero', first: 8, country: 'US', language: 'EN',
    })
  })

  it.each([null, { products: [], pageInfo: lastPage }])('returns no exclusive products when the collection is missing or empty (%j)', async (collection) => {
    shopifyMocks.getCollectionProducts.mockResolvedValue({ collection })

    const page = await useHomePage()
    await expect.poll(() => page.pending.value).toBe(false)
    expect(page.onlyAtOzero.value).toEqual([])
    expect(page.error.value).toBeUndefined()
  })

  afterEach(() => vi.unstubAllGlobals())

  it('exposes Shopify metaobject banners in real API mode', async () => {
    const page = await useHomePage()

    expect(page.heroSlides.value).toEqual([banner])
    expect(page.heroUnavailable.value).toBe(false)
  })

  it('keeps the rest of the homepage available when banner loading fails', async () => {
    shopifyMocks.getHomeBanners.mockRejectedValue(new Error('Shopify content unavailable'))
    await clearNuxtData()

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
    await clearNuxtData()

    const page = await useHomePage()

    expect(page.categories.value).toEqual(featured)
  })

  it('falls back to the current collection list when featured content is unavailable', async () => {
    shopifyMocks.getFeaturedCollections.mockRejectedValue(new Error('Shopify content unavailable'))
    shopifyMocks.getCollections.mockResolvedValue({
      collections: [{ id: 'fallback', handle: 'winter-gloves', title: 'Winter Gloves' }],
      pageInfo: {},
    })
    await clearNuxtData()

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

  it('keeps products empty and keeps market categories empty when Shopify catalog requests fail', async () => {
    shopifyMocks.getFeaturedCollections.mockRejectedValue(new Error('Shopify content unavailable'))
    shopifyMocks.getProducts.mockReset().mockRejectedValue(new Error('Shopify catalog unavailable'))
    shopifyMocks.getCollections.mockRejectedValue(new Error('Shopify catalog unavailable'))
    await clearNuxtData()

    const page = await useHomePage()

    expect(page.products.value).toEqual([])
    expect(page.bestSellers.value).toEqual([])
    expect(page.newArrivals.value).toEqual([])
    expect(page.heroSlides.value).toEqual([banner])
    expect(page.categories.value).toEqual([])
    expect(page.error.value).toBeUndefined()
  })

  it('keeps products empty and keeps market categories empty when Shopify catalog responses are empty', async () => {
    await clearNuxtData()

    const page = await useHomePage()

    expect(page.products.value).toEqual([])
    expect(page.bestSellers.value).toEqual([])
    expect(page.newArrivals.value).toEqual([])
    expect(page.categories.value).toEqual([])
  })

  it('uses the first eight positions in the manual collection and keeps new arrivals independent', async () => {
    const curated = [bestSeller, { ...bestSeller, id: 'curated-second', slug: 'curated-second' }]
    shopifyMocks.getRanking.mockResolvedValue({ collection: { products: curated, pageInfo: lastPage } })
    shopifyMocks.getProducts.mockResolvedValue({ products: [newArrival], pageInfo: lastPage })

    const page = await useHomePage()

    expect(page.products.value).toEqual(curated)
    expect(page.bestSellers.value).toEqual(curated)
    expect(page.newArrivals.value).toEqual([newArrival])
    expect(shopifyMocks.getRanking).toHaveBeenCalledWith(expect.objectContaining({ first: 8 }))
    expect(shopifyMocks.getProducts).toHaveBeenCalledTimes(1)
    expect(shopifyMocks.getProducts).toHaveBeenCalledWith(expect.objectContaining({ first: 8, sortKey: 'CREATED_AT', reverse: 'true' }))
  })

  it.each(['missing', 'empty', 'unavailable'])('falls back to automatic best sellers when the collection is %s', async (outcome) => {
    if (outcome === 'empty') shopifyMocks.getRanking.mockResolvedValue({ collection: { products: [], pageInfo: lastPage } })
    if (outcome === 'unavailable') shopifyMocks.getRanking.mockRejectedValue(new Error('Shopify collection unavailable'))
    shopifyMocks.getProducts.mockReset().mockImplementation(async ({ sortKey }) => ({
      products: sortKey === 'BEST_SELLING' ? [bestSeller] : [newArrival],
      pageInfo: { hasNextPage: false, endCursor: null },
    }))

    const page = await useHomePage()

    expect(page.products.value).toEqual([bestSeller])
    expect(page.bestSellers.value).toEqual([bestSeller])
    expect(page.newArrivals.value).toEqual([newArrival])
    expect(shopifyMocks.getProducts).toHaveBeenCalledWith(expect.objectContaining({ first: 8, sortKey: 'BEST_SELLING' }))
  })

  it.each([
    { sortKey: 'BEST_SELLING', outcome: 'fails' },
    { sortKey: 'CREATED_AT', outcome: 'fails' },
    { sortKey: 'BEST_SELLING', outcome: 'is empty' },
    { sortKey: 'CREATED_AT', outcome: 'is empty' },
  ])('preserves the other product section when $sortKey $outcome', async ({ sortKey, outcome }) => {
    shopifyMocks.getProducts.mockReset().mockImplementation(async (options) => {
      if (options.sortKey === sortKey && outcome === 'fails') {
        throw new Error('Shopify products unavailable')
      }
      return {
        products: options.sortKey === sortKey ? [] : options.sortKey === 'BEST_SELLING' ? [bestSeller] : [newArrival],
        pageInfo: { hasNextPage: false, endCursor: null },
      }
    })

    const page = await useHomePage()

    expect(page.products.value).toEqual(sortKey === 'BEST_SELLING' ? [] : [bestSeller])
    expect(page.bestSellers.value).toEqual(sortKey === 'BEST_SELLING' ? [] : [bestSeller])
    expect(page.newArrivals.value).toEqual(sortKey === 'CREATED_AT' ? [] : [newArrival])
    expect(page.heroSlides.value).toEqual([banner])
    expect(page.error.value).toBeUndefined()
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
    await clearNuxtData()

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
    await clearNuxtData()

    const page = await useHomePage()

    expect(page.editorial.value.imageSrc).toContain('images.unsplash.com')
    expect(page.trustItems.value).toHaveLength(3)
    expect(page.error.value).toBeUndefined()
  })
})
