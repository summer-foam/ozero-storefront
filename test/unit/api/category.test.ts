import { describe, expect, it } from 'vitest'
import { applyMockCollectionQuery } from '../../../services/mock/category-api.mock'
import type { RawCollectionResponse } from '../../../services/adapters/collection.adapter'

const fixture: RawCollectionResponse = {
  adsVMs: [{ image: '/banner.jpg' }],
  redisProductModels: [
    {
      id: 1,
      keyName: 'old-red',
      categoryKeyName: 'winter-gloves',
      sellingPrice: 60,
      sort: 0,
      sales: '25',
      createDate: '2025-01-01T00:00:00Z',
      productSKUInfos: [{ id: 11, stockQuantity: 2 }],
      productSKUSpecValues: [{ skuId: 11, specValueIds: { Color: 101, Size: 201 } }],
    },
    {
      id: 2,
      keyName: 'new-blue',
      categoryKeyName: 'winter-gloves',
      sellingPrice: 40,
      sort: 2,
      sales: '1.2k+',
      createDate: '2026-01-01T00:00:00Z',
      productSKUInfos: [{ id: 12, stockQuantity: 0 }],
      productSKUSpecValues: [{ skuId: 12, specValueIds: { Color: 102, Size: 201 } }],
    },
    {
      id: 4,
      keyName: 'middle-green',
      categoryKeyName: 'winter-gloves',
      sellingPrice: 100,
      sort: 1,
      sales: '500',
      createDate: '2027-01-01T00:00:00Z',
    },
    {
      id: 3,
      keyName: 'work-glove',
      categoryKeyName: 'work',
      sellingPrice: 60,
      sales: '500',
      createDate: '2026-02-01T00:00:00Z',
    },
  ],
}

describe('applyMockCollectionQuery', () => {
  it('applies category, price and specification filters before pagination', () => {
    const result = applyMockCollectionQuery(fixture, {
      page: { pageIndex: 1, pageSize: 12 },
      keyName: 'winter-gloves',
      minPrice: 50,
      maxPrice: 100,
      sortBy: 0,
      specList: [{ id: 5, valueIds: ['101'] }],
    })

    expect(result.redisProductModels?.map(product => product.keyName)).toEqual(['old-red'])
    expect(result.totalCount).toBe(1)
    expect(result.pageCount).toBe(1)
    expect(result.adsVMs).toEqual([{ image: '/banner.jpg' }])
  })

  it('sorts mock results with the same public sort identifiers as the request', () => {
    const baseBody = {
      page: { pageIndex: 1, pageSize: 12 },
      keyName: 'winter-gloves',
      minPrice: 0,
      maxPrice: 0,
      specList: [],
    }

    expect(applyMockCollectionQuery(fixture, { ...baseBody, sortBy: 2 }).redisProductModels?.map(p => p.keyName))
      .toEqual(['old-red', 'middle-green', 'new-blue'])
    expect(applyMockCollectionQuery(fixture, { ...baseBody, sortBy: 0 }).redisProductModels?.map(p => p.keyName))
      .toEqual(['new-blue', 'middle-green', 'old-red'])
    expect(applyMockCollectionQuery(fixture, { ...baseBody, sortBy: 1 }).redisProductModels?.map(p => p.keyName))
      .toEqual(['middle-green', 'new-blue', 'old-red'])
  })

  it('groups mock categories for storefront collections and preserves intentional empty collections', () => {
    const women = applyMockCollectionQuery(fixture, {
      page: { pageIndex: 1, pageSize: 12 },
      keyName: 'women',
    })
    const sale = applyMockCollectionQuery(fixture, {
      page: { pageIndex: 1, pageSize: 12 },
      keyName: 'sale',
    })

    expect(women.redisProductModels?.map(product => product.keyName))
      .toEqual(['old-red', 'work-glove', 'middle-green', 'new-blue'])
    expect(women.totalCount).toBe(4)
    expect(sale.redisProductModels).toEqual([])
    expect(sale.totalCount).toBe(0)
  })
})
