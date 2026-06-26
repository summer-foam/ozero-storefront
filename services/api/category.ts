import type { RawCategory } from '~~/services/adapters/category.adapter'
import type { RawCollectionResponse } from '~~/services/adapters/collection.adapter'
import categoriesFixture from '~~/services/mocks/categories.fixture.json'
import collectionProductsFixture from '~~/services/mocks/collection-products.fixture.json'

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
    const page = (body.page ?? {}) as { pageIndex?: number; pageSize?: number }
    const pageIndex = Number(page.pageIndex ?? 1)
    const pageSize = Number(page.pageSize ?? 12)
    const all = (collectionProductsFixture as RawCollectionResponse).redisProductModels ?? []
    const start = (pageIndex - 1) * pageSize
    return {
      success: true,
      redisProductModels: all.slice(start, start + pageSize),
      totalCount: all.length,
      pageCount: Math.max(1, Math.ceil(all.length / pageSize)),
    }
  }
  return createApiClient()('/Categroy/GetCategroysProduct', {
    method: 'POST',
    body,
  }) as unknown as Promise<RawCollectionResponse>
}
