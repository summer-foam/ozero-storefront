import { useRuntimeConfig } from '#app'
import type { RawProduct } from '~~/services/adapters/product.adapter'
import searchDiscoveryFixture from '~~/services/mocks/search-discovery.fixture.json'
import { listMockProducts } from '~~/services/mock/product.mock'

export interface SearchProductsRequest {
  keyWord: string
  pageIndex: number
  pageSize: number
}

interface RawSearchResponse {
  models: {
    productModels: RawProduct[]
    totalCount: number
    pageCount: number
  }
  blogModels: {
    models: unknown[]
    totalCount: number
    pageCount: number
  }
  eventId: string
}

function buildMockSearchResponse(body: SearchProductsRequest): RawSearchResponse {
  const keyword = body.keyWord.trim().toLowerCase()
  const products = listMockProducts('searchResults').filter((product) => {
    const searchable = [product.productName, product.keyName, product.labels]
      .filter((value): value is string => typeof value === 'string')
      .join(' ')
      .toLowerCase()
    return searchable.includes(keyword)
  })
  const pageIndex = Math.max(1, body.pageIndex)
  const pageSize = Math.max(1, body.pageSize)
  const totalCount = products.length
  const pageCount = Math.ceil(totalCount / pageSize)
  const start = (pageIndex - 1) * pageSize

  return {
    models: {
      productModels: products.slice(start, start + pageSize),
      totalCount,
      pageCount,
    },
    blogModels: {
      models: [],
      totalCount: 0,
      pageCount: 0,
    },
    eventId: 'mock-search',
  }
}

export function createSearchApi() {
  const config = useRuntimeConfig()
  const apiClient = config.public.useMock ? undefined : createApiClient()

  async function searchProducts(body: SearchProductsRequest, currency: string) {
    if (config.public.useMock) return buildMockSearchResponse(body)

    return apiClient!('/Search/GetSearchDataSource', {
      method: 'POST',
      headers: { currency },
      body,
    })
  }

  async function getSearchDiscovery(currency: string) {
    if (config.public.useMock) {
      return {
        ...searchDiscoveryFixture,
        products: listMockProducts('searchDiscovery'),
      }
    }

    return apiClient!('/Search/GetSearchProductDataSourceList', {
      method: 'GET',
      headers: { currency },
    })
  }

  return { searchProducts, getSearchDiscovery }
}
