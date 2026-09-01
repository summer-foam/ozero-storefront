// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { Router } from 'vue-router'
import type { RawCategory } from '../../../services/adapters/category.adapter'
import type { RawCollectionResponse } from '../../../services/adapters/collection.adapter'
import type { RawSpecsResponse } from '../../../services/adapters/spec.adapter'
import { useCollection } from '../../../composables/useCollection'

const collectionMocks = vi.hoisted(() => ({
  getCategories: vi.fn<() => Promise<RawCategory[]>>(),
  getSpecs: vi.fn<() => Promise<RawSpecsResponse>>(),
  getCategoryProducts: vi.fn<(body: Record<string, unknown>) => Promise<RawCollectionResponse>>(),
}))

mockNuxtImport('getCategories', () => collectionMocks.getCategories)
mockNuxtImport('getSpecs', () => collectionMocks.getSpecs)
mockNuxtImport('getCategoryProducts', () => collectionMocks.getCategoryProducts)

const categories: RawCategory[] = [
  {
    id: 1,
    keyName: 'gloves',
    name: 'Gloves',
    seoDescription: 'Winter gloves',
    productCount: 3,
    childeCategroys: [
      { id: 2, keyName: 'winter-gloves', name: 'Winter Gloves', productCount: 2 },
    ],
  },
]

const specs: RawSpecsResponse = {
  maxPrice: 120,
  specVMs: [
    { id: 10, name: 'Size', specValues: [{ id: 20, name: 'M' }] },
  ],
}

function response(page: number): RawCollectionResponse {
  return {
    totalCount: 3,
    pageCount: 3,
    redisProductModels: [
      {
        id: page,
        keyName: `glove-${page}`,
        productName: `Glove ${page}`,
        coverImage: `/glove-${page}.jpg`,
        sellingPrice: 10 * page,
        currencyName: 'USD',
        productSKUInfos: [{ id: `sku-${page}`, stock: page === 2 ? 0 : 5 }],
      },
    ],
    adsVMs: page === 1 ? [{ image: '/banners/gloves.jpg' }] : [],
  }
}

describe('useCollection', () => {
  let routerPush: ReturnType<typeof vi.spyOn<Router, 'push'>>

  beforeEach(async () => {
    vi.restoreAllMocks()
    collectionMocks.getCategories.mockResolvedValue(categories)
    collectionMocks.getSpecs.mockResolvedValue(specs)
    collectionMocks.getCategoryProducts.mockImplementation(async (body) => {
      const page = body.page as { pageIndex?: number }
      return response(Number(page.pageIndex ?? 1))
    })
    await clearNuxtData()
    await useRouter().push({ path: '/collections/gloves', query: {} })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
  })

  it('parses route filters, loads metadata, and accumulates product pages', async () => {
    routerPush.mockRestore()
    await useRouter().push({ path: '/collections/gloves', query: { page: '2', sort: 'newest', spec_10: '20' } })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
    const collection = await useCollection(ref('gloves'))
    await expect.poll(() => collection.category.value?.slug).toBe('gloves')
    await expect.poll(() => collection.products.value.length).toBe(2)

    expect(collection.filters.value).toMatchObject({
      page: 2,
      sort: 'newest',
      specs: { 10: ['20'] },
    })
    expect(collection.category.value).toMatchObject({ slug: 'gloves', title: 'Gloves' })
    expect(collection.spec.value).toMatchObject({ maxPrice: 120 })
    expect(collection.products.value.map(product => product.slug)).toEqual(['glove-1', 'glove-2'])
    expect(collection.totalCount.value).toBe(3)
    expect(collection.hasMore.value).toBe(true)
    expect(collection.banner.value).toBe('/banners/gloves.jpg')
    expect(collectionMocks.getCategoryProducts).toHaveBeenCalledTimes(2)
  })

  it('loads every backend page before applying the availability filter', async () => {
    routerPush.mockRestore()
    await useRouter().push({ path: '/collections/gloves', query: { page: '2', availability: 'in-stock' } })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
    const collection = await useCollection(ref('gloves'))
    await expect.poll(() => collection.products.value.length).toBe(2)

    expect(collection.products.value.map(product => product.slug)).toEqual(['glove-1', 'glove-3'])
    expect(collection.totalCount.value).toBe(2)
    expect(collection.pageCount.value).toBe(1)
  })

  it('resolves metadata for a nested category slug', async () => {
    const collection = await useCollection(ref('winter-gloves'))

    await expect.poll(() => collection.category.value?.slug).toBe('winter-gloves')
    expect(collection.category.value?.title).toBe('Winter Gloves')
  })

  it('resolves an explicit storefront collection omitted by the backend category tree', async () => {
    const collection = await useCollection(ref('men'))

    expect(collection.category.value).toMatchObject({
      id: 'storefront-men',
      slug: 'men',
      title: 'Men',
    })
    expect(collectionMocks.getCategoryProducts).toHaveBeenCalledWith(expect.objectContaining({
      keyName: 'men',
    }))
  })

  it('pushes normalized query updates and fetches only the next page when loading more', async () => {
    routerPush.mockRestore()
    await useRouter().push({ path: '/collections/gloves', query: { page: '2', sort: 'best-selling' } })
    routerPush = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined as Awaited<ReturnType<Router['push']>>)
    const collection = await useCollection(ref('gloves'))
    await expect.poll(() => collection.pageCount.value).toBe(3)

    collection.update({ sort: 'newest' })
    expect(routerPush).toHaveBeenLastCalledWith({ query: { sort: 'newest' } })

    const callsBeforeLoadMore = collectionMocks.getCategoryProducts.mock.calls.length
    await collection.loadMore()
    expect(routerPush).toHaveBeenLastCalledWith({ query: { sort: 'best-selling', page: '3' } })
    expect(collectionMocks.getCategoryProducts.mock.calls.length - callsBeforeLoadMore).toBe(1)
    expect(collectionMocks.getCategoryProducts.mock.calls.at(-1)?.[0]).toMatchObject({
      page: { pageIndex: 3, pageSize: 12 },
    })
    expect(collection.products.value.map(product => product.slug)).toEqual(['glove-1', 'glove-2', 'glove-3'])
  })

  it('keeps existing products and exposes a retryable error when loading more fails', async () => {
    const collection = await useCollection(ref('gloves'))
    await expect.poll(() => collection.products.value.length).toBe(1)

    collectionMocks.getCategoryProducts.mockRejectedValueOnce(new Error('network unavailable'))
    routerPush.mockClear()
    await collection.loadMore()

    expect(collection.products.value.map(product => product.slug)).toEqual(['glove-1'])
    expect(collection.loadMoreError.value).toBe("We couldn't load more products. Please try again.")
    expect(routerPush).not.toHaveBeenCalled()

    await collection.loadMore()
    expect(collection.loadMoreError.value).toBeNull()
    expect(routerPush).toHaveBeenLastCalledWith({ query: { page: '2' } })
    expect(collection.products.value.map(product => product.slug)).toEqual(['glove-1', 'glove-2'])
  })
})
