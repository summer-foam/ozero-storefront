import { describe, it, expect } from 'vitest'
import { mapCollectionResult } from '../../../services/adapters/collection.adapter'

describe('mapCollectionResult', () => {
  it('maps products and pagination counts', () => {
    const res = mapCollectionResult({
      totalCount: 24,
      pageCount: 2,
      redisProductModels: [
        { id: 1, keyName: 'glove-a', productName: 'Glove A', coverImage: '/a.jpg', sellingPrice: 49 },
      ],
    })
    expect(res.totalCount).toBe(24)
    expect(res.pageCount).toBe(2)
    expect(res.products).toHaveLength(1)
    expect(res.products[0]).toMatchObject({ id: '1', slug: 'glove-a', title: 'Glove A', price: 49 })
  })
  it('returns safe defaults for empty/missing input', () => {
    expect(mapCollectionResult(undefined)).toEqual({ products: [], totalCount: 0, pageCount: 0 })
  })

  it('maps the first category ad image as the collection banner', () => {
    expect(mapCollectionResult({
      adsVMs: [
        { title: 'Winter', image: '/banners/winter.jpg' },
        { title: 'Backup', image: '/banners/backup.jpg' },
      ],
    }).banner).toBe('/banners/winter.jpg')
  })
})
