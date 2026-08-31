// @vitest-environment nuxt

import { stat } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiMocks = vi.hoisted(() => ({
  createApiClient: vi.fn(),
  request: vi.fn(),
}))
vi.mock('../../../services/api/client', () => ({ createApiClient: apiMocks.createApiClient }))
vi.mock('#app', async (importOriginal) => {
  const original = await importOriginal<typeof import('#app')>()
  return {
    ...original,
    useRuntimeConfig: () => globalThis.useRuntimeConfig?.() ?? original.useRuntimeConfig(),
  }
})

describe('search API', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock: false } }))
    apiMocks.createApiClient.mockReturnValue(apiMocks.request)
  })

  it('posts the exact product-search request with currency', async () => {
    apiMocks.request.mockResolvedValue({ models: { productModels: [] } })
    const { createSearchApi } = await import('../../../services/api/search')
    const { searchProducts } = createSearchApi()

    await searchProducts({ keyWord: 'winter', pageIndex: 2, pageSize: 12 }, 'USD')

    expect(apiMocks.request).toHaveBeenCalledWith('/Search/GetSearchDataSource', {
      method: 'POST',
      headers: { currency: 'USD' },
      body: { keyWord: 'winter', pageIndex: 2, pageSize: 12 },
    })
  })

  it('gets discovery data with currency', async () => {
    apiMocks.request.mockResolvedValue({ products: [], words: [] })
    const { createSearchApi } = await import('../../../services/api/search')
    const { getSearchDiscovery } = createSearchApi()

    await getSearchDiscovery('CAD')

    expect(apiMocks.request).toHaveBeenCalledWith('/Search/GetSearchProductDataSourceList', {
      method: 'GET',
      headers: { currency: 'CAD' },
    })
  })

  it('filters and paginates local products without calling the network in mock mode', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock: true } }))
    const { createSearchApi } = await import('../../../services/api/search')
    const { searchProducts, getSearchDiscovery } = createSearchApi()

    const result = await searchProducts({ keyWord: 'GLOVE', pageIndex: 1, pageSize: 2 }, 'USD')
    const discovery = await getSearchDiscovery('USD')

    expect(result.models.productModels).toHaveLength(2)
    expect(result.models.totalCount).toBeGreaterThan(2)
    expect(result.models.pageCount).toBeGreaterThan(1)
    expect(discovery.words).toContain('winter gloves')
    expect(apiMocks.request).not.toHaveBeenCalled()
  })

  it('publishes mock discovery product images that exist under public', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock: true } }))
    const { createSearchApi } = await import('../../../services/api/search')
    const { getSearchDiscovery } = createSearchApi()

    const discovery = await getSearchDiscovery('USD')
    const publicRoot = resolve(process.cwd(), 'public')
    expect(discovery.products.length).toBeGreaterThan(0)
    const imageChecks = discovery.products.map(async (product) => {
      const imagePath = resolve(publicRoot, product.coverImage.replace(/^[\\/]+/, ''))
      expect(relative(publicRoot, imagePath)).not.toMatch(/^\.\.(?:[\\/]|$)/)
      expect((await stat(imagePath)).isFile()).toBe(true)
    })

    await Promise.all(imageChecks)
  })

  it('captures runtime config and the API client before delayed requests run', async () => {
    const runtimeConfig = vi.fn(() => ({ public: { useMock: false } }))
    vi.stubGlobal('useRuntimeConfig', runtimeConfig)
    apiMocks.request.mockResolvedValue({ products: [], words: [] })
    const { createSearchApi } = await import('../../../services/api/search')

    const { getSearchDiscovery } = createSearchApi()
    expect(runtimeConfig).toHaveBeenCalledTimes(1)
    expect(apiMocks.createApiClient).toHaveBeenCalledTimes(1)

    vi.stubGlobal('useRuntimeConfig', () => {
      throw new Error('runtime config accessed after setup')
    })
    await getSearchDiscovery('USD')

    expect(apiMocks.request).toHaveBeenCalledWith('/Search/GetSearchProductDataSourceList', {
      method: 'GET',
      headers: { currency: 'USD' },
    })
  })
})
