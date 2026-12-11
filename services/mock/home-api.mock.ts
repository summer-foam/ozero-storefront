import type { RawHomeData } from '~~/services/adapters/home.adapter'
import type { RawProduct } from '~~/services/adapters/product.adapter'
import homeFixture from '~~/services/mocks/home.fixture.json'
import { listMockProducts } from '~~/services/mock/product.mock'

// Local preview data only. Live storefront data comes from Shopify.
export async function getHomeData(): Promise<RawHomeData> {
  return { ...homeFixture, homeNewProducts: listMockProducts('home') } as unknown as RawHomeData
}

export async function getBestSellers(): Promise<RawProduct[]> {
  return listMockProducts('bestSellers') as RawProduct[]
}

export async function getNewArrivals(): Promise<RawProduct[]> {
  return listMockProducts('newArrivals') as RawProduct[]
}

export async function getOnlyAtOzero(): Promise<RawProduct[]> {
  return (await getBestSellers()).slice(0, 4)
}
