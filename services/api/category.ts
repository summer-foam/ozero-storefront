import type { RawCategory } from '~~/services/adapters/category.adapter'
import type { RawCollectionResponse } from '~~/services/adapters/collection.adapter'
import categoriesFixture from '~~/services/mocks/categories.fixture.json'
import collectionProductsFixture from '~~/services/mocks/collection-products.fixture.json'
import { getMockCollectionCategoryKeys } from '~~/config/storefront-collections'
import { listMockProducts } from '~~/services/mock/product.mock'

interface CollectionRequestBody {
  page?: { pageIndex?: number; pageSize?: number }
  keyName?: string
  minPrice?: number
  maxPrice?: number
  sortBy?: number
  specList?: Array<{ id?: number; valueIds?: string[] }>
}

function productPrice(product: NonNullable<RawCollectionResponse['redisProductModels']>[number]): number {
  const sku = product.defaultSKU
    ?? product.productSKUInfos?.find(item => item.isDefault)
    ?? product.productSKUInfos?.[0]
  return Number(product.sellingPrice ?? sku?.sellingPrice ?? product.price ?? 0)
}

function salesValue(value: string | number | null | undefined): number {
  if (typeof value === 'number') return value
  const normalized = String(value ?? '').trim().toLowerCase().replace(/\+/g, '')
  const amount = Number.parseFloat(normalized)
  if (!Number.isFinite(amount)) return 0
  if (normalized.endsWith('k')) return amount * 1_000
  if (normalized.endsWith('m')) return amount * 1_000_000
  return amount
}

function productSpecValueIds(product: NonNullable<RawCollectionResponse['redisProductModels']>[number]): Set<string> {
  return new Set(
    (product.productSKUSpecValues ?? [])
      .flatMap(item => Object.values(item.specValueIds ?? {}))
      .map(String),
  )
}

export function applyMockCollectionQuery(
  fixture: RawCollectionResponse,
  body: CollectionRequestBody,
): RawCollectionResponse {
  const pageIndex = Math.max(1, Number(body.page?.pageIndex ?? 1))
  const pageSize = Math.max(1, Number(body.page?.pageSize ?? 12))
  const minPrice = Number(body.minPrice ?? 0)
  const maxPrice = Number(body.maxPrice ?? 0)
  const categoryKey = String(body.keyName ?? '')
  const groupedCategoryKeys = getMockCollectionCategoryKeys(categoryKey)
  const specs = body.specList ?? []
  const products = [...(fixture.redisProductModels ?? [])]
    .filter((product) => {
      if (!categoryKey) return true
      if (groupedCategoryKeys) return groupedCategoryKeys.includes(String(product.categoryKeyName ?? ''))
      return !product.categoryKeyName || product.categoryKeyName === categoryKey
    })
    .filter((product) => {
      const price = productPrice(product)
      return (!minPrice || price >= minPrice) && (!maxPrice || price <= maxPrice)
    })
    .filter((product) => {
      if (!specs.length) return true
      const assigned = productSpecValueIds(product)
      return specs.every(spec => (spec.valueIds ?? []).some(valueId => assigned.has(String(valueId))))
    })

  const sortBy = Number(body.sortBy ?? 2)
  products.sort((a, b) => {
    if (sortBy === 0) return salesValue(b.sales) - salesValue(a.sales)
    if (sortBy === 1) return Date.parse(b.createDate ?? '') - Date.parse(a.createDate ?? '')
    return Number(a.sort ?? 0) - Number(b.sort ?? 0)
  })

  const totalCount = products.length
  const start = (pageIndex - 1) * pageSize
  return {
    ...fixture,
    redisProductModels: products.slice(start, start + pageSize),
    totalCount,
    pageCount: totalCount ? Math.ceil(totalCount / pageSize) : 0,
  }
}

export async function getCategories(): Promise<RawCategory[]> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=false to use the real endpoint).
  if (config.public.useMock) return categoriesFixture as unknown as RawCategory[]
  return createApiClient()('/Categroy/GetCategroys') as unknown as Promise<RawCategory[]>
}

export async function getCategoryProducts(body: Record<string, unknown>): Promise<RawCollectionResponse> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=false to use the real endpoint).
  if (config.public.useMock) {
    const completeFixture = {
      ...collectionProductsFixture,
      redisProductModels: listMockProducts('collection'),
    } as RawCollectionResponse
    return applyMockCollectionQuery(completeFixture, body as CollectionRequestBody)
  }
  return createApiClient()('/Categroy/GetCategroysProduct', {
    method: 'POST',
    body,
  }) as unknown as Promise<RawCollectionResponse>
}
