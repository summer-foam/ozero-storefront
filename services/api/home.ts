import type { RawHomeData } from '~~/services/adapters/home.adapter'
import type { RawProduct } from '~~/services/adapters/product.adapter'
import homeFixture from '~~/services/mocks/home.fixture.json'
import bestSellersFixture from '~~/services/mocks/best-sellers.fixture.json'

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
