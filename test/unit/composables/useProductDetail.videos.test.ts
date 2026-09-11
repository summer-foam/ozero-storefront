// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useProductDetail } from '../../../composables/useProductDetail'
import { useRuntimeConfig } from '#imports'

const api = vi.hoisted(() => ({ getShopifyProductByHandle: vi.fn(), getShopifyProductRecommendations: vi.fn() }))
mockNuxtImport('useStorefrontMarket', () => () => ({ countryCode: { value: 'US' }, language: { value: 'EN' } }))
vi.mock('../../../services/api/shopify', () => api)

describe('PDP video pagination', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useRuntimeConfig().public.useMock = false
  })

  it('pages through the loaded product videos and never mixes another product into the result', async () => {
    api.getShopifyProductByHandle.mockResolvedValue({ product: { id: 'product-1', videos: [
      { id: 'v1', url: 'https://cdn.shopify.com/one.mp4' },
      { id: 'v2', url: 'https://cdn.shopify.com/two.mp4' },
      { id: 'v3', url: 'https://cdn.shopify.com/three.mp4' },
    ] } })
    const detail = useProductDetail()
    await detail.fetchBySlug('glove')
    expect(await detail.fetchVideos('product-1', 1, 2)).toMatchObject({ videos: [{ id: 'v1' }, { id: 'v2' }], pageCount: 2, totalCount: 3, hasMore: true })
    expect(await detail.fetchVideos('product-1', 2, 2)).toMatchObject({ videos: [{ id: 'v3' }], pageCount: 2, totalCount: 3, hasMore: false })
    expect(await detail.fetchVideos('product-1', 3, 2)).toMatchObject({ videos: [], totalCount: 3, hasMore: false })
    expect(await detail.fetchVideos('other')).toEqual({ videos: [], pageCount: 0, totalCount: 0, hasMore: false })
    api.getShopifyProductByHandle.mockResolvedValue({ product: null })
    await detail.fetchBySlug('missing')
    expect(await detail.fetchVideos('product-1')).toMatchObject({ videos: [], totalCount: 0 })
  })

  it('rejects invalid pagination values', async () => {
    const detail = useProductDetail()
    await expect(detail.fetchVideos('product-1', 0, 20)).rejects.toThrow(RangeError)
    await expect(detail.fetchVideos('product-1', 1, 0)).rejects.toThrow(RangeError)
    await expect(detail.fetchVideos('product-1', 1, 1.5)).rejects.toThrow(RangeError)
  })

  it('keeps the latest product when an older request finishes after it', async () => {
    const firstProduct = { id: 'first', videos: [{ id: 'old', url: 'https://cdn.shopify.com/old.mp4' }] }
    let resolveFirst!: (response: { product: typeof firstProduct }) => void
    api.getShopifyProductByHandle
      .mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve }))
      .mockResolvedValueOnce({ product: { id: 'second', videos: [{ id: 'current', url: 'https://cdn.shopify.com/current.mp4' }] } })
    const detail = useProductDetail()
    const firstRequest = detail.fetchBySlug('first')
    await detail.fetchBySlug('second')
    resolveFirst({ product: firstProduct })
    await firstRequest
    expect(await detail.fetchVideos('second')).toMatchObject({ videos: [{ id: 'current' }], totalCount: 1 })
    expect(await detail.fetchVideos('first')).toMatchObject({ videos: [], totalCount: 0 })
    await detail.fetchRelated()
    expect(api.getShopifyProductRecommendations).toHaveBeenCalledWith('second', { country: 'US', language: 'EN' })
  })
})
