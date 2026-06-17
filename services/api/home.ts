import type { RawHomeData } from '~~/services/adapters/home.adapter'
import type { RawProduct } from '~~/services/adapters/product.adapter'
import homeFixture from '~~/services/mocks/home.fixture.json'
import bestSellersFixture from '~~/services/mocks/best-sellers.fixture.json'
import newArrivalsFixture from '~~/services/mocks/new-arrivals.fixture.json'

export async function getHomeData(): Promise<RawHomeData> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=false to use the real endpoint).
  if (config.public.useMock) return homeFixture as unknown as RawHomeData
  return createApiClient()('/home/GetHomeDataSource') as unknown as Promise<RawHomeData>
}

export async function getBestSellers(): Promise<RawProduct[]> {
  const config = useRuntimeConfig()
  // TODO: the backend has no dedicated best-seller product list yet (`bestSellers`
  // in the Home payload is banner-shaped), so serve a mock fixture. Repoint to the
  // real endpoint once one is verified live (NUXT_PUBLIC_USE_MOCK=false).
  if (config.public.useMock) return bestSellersFixture as unknown as RawProduct[]
  return createApiClient()('/product/GetHotProducts') as unknown as Promise<RawProduct[]>
}

export async function getNewArrivals(): Promise<RawProduct[]> {
  const config = useRuntimeConfig()
  // TODO: serving a mock fixture until the live endpoint is verified
  // (set NUXT_PUBLIC_USE_MOCK=false to use the real endpoint).
  if (config.public.useMock) return newArrivalsFixture as unknown as RawProduct[]
  // POST /product/GetNewProducts returns NewProductsResponse; the storefront list
  // lives under `newArrivals` (same ProductModel shape as best sellers).
  // The client is cast to a loose signature so Nuxt's typed-route inference doesn't
  // recurse on the literal path + POST options (TS2321 "excessive stack depth").
  const client = createApiClient() as unknown as (
    path: string,
    opts: { method: string; body: Record<string, unknown> }
  ) => Promise<{ newArrivals?: RawProduct[] }>
  const res = await client('/product/GetNewProducts', {
    method: 'POST',
    body: { pageIndex: 1, pageSize: 8, minPrice: 0, maxPrice: 0, specList: [] }
  })
  return res?.newArrivals ?? []
}
