import { describe, expect, it } from 'vitest'
import {
  InvalidSearchResponseError,
  mapSearchDiscovery,
  mapSearchResult,
} from '../../../services/adapters/search.adapter'

const glove = {
  id: 41,
  keyName: 'thermal-glove',
  productName: 'Thermal Glove',
  coverImage: '/thermal.jpg',
  country: 'USD',
  productSKUInfos: [{ id: 401, sellingPrice: 39, originalPrice: 49, stockQuantity: 8, currencyName: 'USD' }],
}

describe('search adapters', () => {
  it('maps preferred and fallback product collections without duplicates', () => {
    const result = mapSearchResult({
      models: {
        productModels: [glove],
        models: [glove, { ...glove, id: 42, keyName: 'work-glove', productName: 'Work Glove' }],
        pageCount: '2',
        totalCount: '13',
      },
      blogModels: {
        models: [{ id: 7, keyName: 'winter-guide', title: 'Winter Guide' }],
        productModels: [glove],
      },
      eventId: 'event-1',
    })

    expect(result.products.map(product => product.slug)).toEqual(['thermal-glove', 'work-glove'])
    expect(result.totalCount).toBe(13)
    expect(result.pageCount).toBe(2)
    expect(result.eventId).toBe('event-1')
    expect(result.blogPosts).toEqual([{ id: '7', slug: 'winter-guide', title: 'Winter Guide' }])
  })

  it('accepts a valid empty product page', () => {
    expect(mapSearchResult({ models: { productModels: [], pageCount: 0, totalCount: 0 } })).toMatchObject({
      products: [],
      totalCount: 0,
      pageCount: 0,
    })
  })

  it('rejects a response that has no product result section', () => {
    expect(() => mapSearchResult({ eventId: 'broken' })).toThrow(InvalidSearchResponseError)
  })

  it('normalizes discovery words and products', () => {
    const discovery = mapSearchDiscovery({ products: [glove], words: [' winter ', '', 'winter', 'work'] })
    expect(discovery.words).toEqual(['winter', 'work'])
    expect(discovery.products[0]).toMatchObject({ slug: 'thermal-glove', title: 'Thermal Glove' })
  })

  it('ignores malformed words and deduplicates them without changing the first label', () => {
    const discovery = mapSearchDiscovery({
      words: [' Winter ', null, 42, { word: 'object' }, 'winter', 'WINTER GLOVES', ' winter gloves ', 'work'],
    })

    expect(discovery.words).toEqual(['Winter', 'WINTER GLOVES', 'work'])
  })
})
