import type { RawCategory } from '~~/services/adapters/category.adapter'
import categoriesFixture from '~~/services/mocks/categories.fixture.json'

export async function getCategories(): Promise<RawCategory[]> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=false to use the real endpoint).
  if (config.public.useMock) return categoriesFixture as unknown as RawCategory[]
  return createApiClient()('/Categroy/GetCategroys') as unknown as Promise<RawCategory[]>
}

export async function getCategoryProducts(body: Record<string, unknown>) {
  return createApiClient()('/Categroy/GetCategroysProduct', {
    method: 'POST',
    body
  })
}
