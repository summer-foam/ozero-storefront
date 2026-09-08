import categoriesFixture from '~~/services/mocks/categories.fixture.json'
import { mapCategory, type RawCategory } from '~~/services/adapters/category.adapter'
import { mapBestSeller, mapProductCard } from '~~/services/adapters/product.adapter'
import { listMockProducts } from '~~/services/mock/product.mock'
import type { Category } from '~~/types/category'
import type { BestSeller, ProductCard } from '~~/types/product'

export interface HomeCatalogFallback {
  bestSellers: BestSeller[]
  newArrivals: ProductCard[]
  categories: Category[]
}

export function getHomeCatalogFallback(): HomeCatalogFallback {
  return {
    bestSellers: listMockProducts('bestSellers').map(mapBestSeller),
    newArrivals: listMockProducts('newArrivals').map(mapProductCard),
    categories: (categoriesFixture as unknown as RawCategory[]).map(mapCategory),
  }
}
