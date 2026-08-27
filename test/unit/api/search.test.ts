// @vitest-environment nuxt

import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiMocks = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('../../../services/api/client', () => ({ createApiClient: () => apiMocks.request }))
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
  })

  it('posts the exact product-search request with currency', async () => {
    apiMocks.request.mockResolvedValue({ models: { productModels: [] } })
    const { searchProducts } = await import('../../../services/api/search')

    await searchProducts({ keyWord: 'winter', pageIndex: 2, pageSize: 12 }, 'USD')

    expect(apiMocks.request).toHaveBeenCalledWith('/Search/GetSearchDataSource', {
      method: 'POST',
      headers: { currency: 'USD' },
      body: { keyWord: 'winter', pageIndex: 2, pageSize: 12 },
    })
  })

  it('gets discovery data with currency', async () => {
    apiMocks.request.mockResolvedValue({ products: [], words: [] })
    const { getSearchDiscovery } = await import('../../../services/api/search')

    await getSearchDiscovery('CAD')

    expect(apiMocks.request).toHaveBeenCalledWith('/Search/GetSearchProductDataSourceList', {
      method: 'GET',
      headers: { currency: 'CAD' },
    })
  })

  it('filters and paginates local products without calling the network in mock mode', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock: true } }))
    const { searchProducts, getSearchDiscovery } = await import('../../../services/api/search')

    const result = await searchProducts({ keyWord: 'GLOVE', pageIndex: 1, pageSize: 2 }, 'USD')
    const discovery = await getSearchDiscovery('USD')

    expect(result.models.productModels).toHaveLength(2)
    expect(result.models.totalCount).toBeGreaterThan(2)
    expect(result.models.pageCount).toBeGreaterThan(1)
    expect(discovery.words).toContain('winter gloves')
    expect(apiMocks.request).not.toHaveBeenCalled()
  })
})
