import { describe, expect, it } from 'vitest'
import { mapShopifySpecData, mapShopifyCollectionCount, toShopifyCollectionFilters } from '../../../services/adapters/shopify-spec.adapter'

describe('Shopify collection specifications', () => {
  it('restores historical IDs, option order and color swatches independently of Shopify label language', () => {
    const data = mapShopifySpecData([{ id: 'filter.v.price', values: [{ input: '{"price":{"min":0,"max":87.25}}' }] }])
    expect(data.maxPrice).toBe(87.25)
    expect(data.facets.map(f => [f.id, f.name, f.values.map(v => [v.id, v.label])])).toEqual([
      ['5', 'Color', [['11', 'Black'], ['12', 'Sand'], ['13', 'Navy']]],
      ['6', 'Size', [['21', 'S'], ['22', 'M'], ['23', 'L']]],
    ])
    expect(data.facets[0]?.values[1]).toMatchObject({ swatch: '#d2b48c', type: 1 })
  })

  it('translates old URL IDs into OR choices within each group and combined price/availability conditions', () => {
    expect(toShopifyCollectionFilters({ page: 1, sort: 'featured', specs: { 5: ['11', '13'], 6: ['22'] }, minPrice: 12.5, maxPrice: 60, inStockOnly: true })).toEqual([
      { variantOption: { name: 'Color', value: 'Black' } },
      { variantOption: { name: 'Color', value: 'Navy' } },
      { variantOption: { name: 'Size', value: 'M' } },
      { price: { min: 12.5, max: 60 } },
      { available: true },
    ])
    expect(() => toShopifyCollectionFilters({ page: 1, sort: 'featured', specs: { 5: ['bad'] } })).toThrow()
  })

  it('counts all matching products, selecting only the available count when requested', () => {
    const filters = [{ id: 'filter.v.availability', values: [
      { count: 29, input: '{"available":true}' }, { count: 4, input: '{"available":false}' },
    ] }]
    expect(mapShopifyCollectionCount(filters)).toBe(33)
    expect(mapShopifyCollectionCount(filters, true)).toBe(29)
    expect(mapShopifyCollectionCount([])).toBeUndefined()
  })
})
