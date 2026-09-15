// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RawCategory } from '../../../services/adapters/category.adapter'
import type { RawHomeData } from '../../../services/adapters/home.adapter'
import type { RawProduct } from '../../../services/adapters/product.adapter'
import { useHomePage } from '../../../composables/useHomePage'

const homeMocks = vi.hoisted(() => ({
  getHomeData: vi.fn<() => Promise<RawHomeData>>(),
  getCategories: vi.fn<() => Promise<RawCategory[]>>(),
  getBestSellers: vi.fn<() => Promise<RawProduct[]>>(),
  getNewArrivals: vi.fn<() => Promise<RawProduct[]>>(),
}))

mockNuxtImport('getHomeData', () => homeMocks.getHomeData)
mockNuxtImport('getCategories', () => homeMocks.getCategories)
mockNuxtImport('getBestSellers', () => homeMocks.getBestSellers)
mockNuxtImport('getNewArrivals', () => homeMocks.getNewArrivals)

const homeData: RawHomeData = {
  bannerVMs: [
    {
      title: 'Winter Ready',
      mainText: 'Gloves for Winter',
      subText: 'Warm grip for cold days',
      image: '/hero.jpg',
      linkUrl: '/collections/gloves',
    },
  ],
  homeNewProducts: [
    { id: 1, keyName: 'hero-glove', productName: 'Hero Glove', coverImage: '/hero-glove.jpg', sellingPrice: 49 },
  ],
}

describe('useHomePage', () => {
  beforeEach(async () => {
    homeMocks.getHomeData.mockResolvedValue(homeData)
    homeMocks.getCategories.mockResolvedValue([
      { id: 10, keyName: 'gloves', name: 'Gloves', imageUrl: '/gloves.jpg' },
    ])
    homeMocks.getBestSellers.mockResolvedValue([
      { id: 20, keyName: 'best-glove', productName: 'Best Glove', coverImage: '/best.jpg', sellingPrice: 59, labels: 'Best Seller' },
    ])
    homeMocks.getNewArrivals.mockResolvedValue([
      { id: 30, keyName: 'new-glove', productName: 'New Glove', coverImage: '/new.jpg', sellingPrice: 69 },
    ])
    await clearNuxtData('home-page:US:en-US:USD')
  })

  it('exposes homepage data through stable frontend models', async () => {
    const page = await useHomePage()

    expect(page.heroSlides.value[0]).toMatchObject({
      eyebrow: 'Winter Ready',
      title: 'Gloves for Winter',
      subtitle: 'Warm grip for cold days',
      imageSrc: '/hero.jpg',
      primaryCta: { to: '/collections/gloves' },
    })
    expect(page.products.value[0]).toMatchObject({ slug: 'hero-glove', title: 'Hero Glove', price: 49 })
    expect(page.categories.value[0]).toMatchObject({ slug: 'gloves', title: 'Gloves' })
    expect(page.bestSellers.value[0]).toMatchObject({ slug: 'best-glove', title: 'Best Glove', badge: 'Best Seller' })
    expect(page.newArrivals.value[0]).toMatchObject({ slug: 'new-glove', title: 'New Glove' })
  })

  it('returns empty arrays when source endpoints return empty payloads', async () => {
    homeMocks.getHomeData.mockResolvedValue({})
    homeMocks.getCategories.mockResolvedValue([])
    homeMocks.getBestSellers.mockResolvedValue([])
    homeMocks.getNewArrivals.mockResolvedValue([])
    await clearNuxtData('home-page:US:en-US:USD')

    const page = await useHomePage()

    expect(page.heroSlides.value).toEqual([])
    expect(page.products.value).toEqual([])
    expect(page.categories.value).toEqual([])
    expect(page.bestSellers.value).toEqual([])
    expect(page.newArrivals.value).toEqual([])
  })
})
