import { describe, expect, it } from 'vitest'
import { mapShopifySpecData, mapShopifyCollectionCount, normalizeShopifySpecMap, toShopifyCollectionFilters } from '../../../services/adapters/shopify-spec.adapter'

const input = (name: string, value: string) => JSON.stringify({ variantOption: { name, value } })

describe('Shopify collection specifications', () => {
  it('maps current options in facet order, preserving canonical values and localized labels', () => {
    const data = mapShopifySpecData([
      { id: 'custom-size', label: 'サイズ', values: [
        { input: 'broken' }, { input: input('SIZE', 'XL') }, { input: input('Size', 'S'), count: 0 },
      ] },
      { id: 'filter.v.option.colour', label: 'カラー', values: [
        { label: '黄色', input: input('Colour', 'Yellow'), count: 5, swatch: { color: '#ffe000', image: { image: { url: 'https://example.com/yellow.png' } } } },
        { input: input('Colour', 'Black Gray'), swatch: { color: '#444444' } },
        { input: input('Colour', 'Dark Grey') }, { input: input('Colour', 'Custom Pattern') },
        { input: input('Colour', 'Yellow'), label: 'Duplicate' }, { input: input('Colour', 'Navy'), count: 0 },
        { input: input('Colour', ' ') }, { input: input('Size', 'L') },
      ] },
      { id: 'filter.v.price', values: [{ input: '{"price":{"min":0,"max":87.25}}' }] },
    ])
    expect(data.maxPrice).toBe(87.25)
    expect(data.facets).toEqual([
      { id: '5', name: 'カラー', optionName: 'Colour', values: [
        { id: 'Yellow', label: '黄色', swatch: 'https://example.com/yellow.png', type: 0 },
        { id: 'Black Gray', label: 'Black Gray', swatch: '#444444', type: 1 },
        { id: 'Dark Grey', label: 'Dark Grey', swatch: '#454545', type: 1 },
        { id: 'Custom Pattern', label: 'Custom Pattern' },
      ] },
      { id: '6', name: 'サイズ', optionName: 'Size', values: [{ id: 'XL', label: 'XL' }] },
    ])
  })

  it('omits absent or empty facets and recognizes a colour option by its input', () => {
    expect(mapShopifySpecData([]).facets).toEqual([])
    expect(mapShopifySpecData([
      { id: 'translated-option', values: [{ input: input('cOlOr', 'Sand') }] },
      { id: 'filter.v.option.size', values: [{ input: input('Size', 'XL'), count: 0 }] },
    ]).facets).toEqual([{ id: '5', name: 'Color', optionName: 'Color', values: [{ id: 'Sand', label: 'Sand', swatch: '#d2b48c', type: 1 }] }])
  })

  it('translates old URL IDs into OR choices within each group and combined price/availability conditions', () => {
    expect(toShopifyCollectionFilters({ page: 1, sort: 'featured', specs: { 5: ['11', '13'], 6: ['22'] }, minPrice: 12.5, maxPrice: 60, inStockOnly: true })).toEqual([
      { variantOption: { name: 'Color', value: 'Black' } },
      { variantOption: { name: 'Color', value: 'Navy' } },
      { variantOption: { name: 'Size', value: 'M' } },
      { price: { min: 12.5, max: 60 } },
      { available: true },
    ])
    expect(normalizeShopifySpecMap({ 5: ['11', 'Black', '12', 'Yellow'], 6: ['21', '22', '23', 'XL'] })).toEqual({ 5: ['Black', 'Sand', 'Yellow'], 6: ['S', 'M', 'L', 'XL'] })
  })

  it('uses configured Colour and validates values while accepting new canonical options', () => {
    expect(toShopifyCollectionFilters({ page: 1, sort: 'featured', specs: { 5: ['Yellow', 'Black Gray', '11', 'Black'], 6: ['XL'] } }, [
      { id: '5', optionName: 'Colour', name: '색상', values: [] },
    ])).toEqual([
      { variantOption: { name: 'Colour', value: 'Yellow' } },
      { variantOption: { name: 'Colour', value: 'Black Gray' } },
      { variantOption: { name: 'Colour', value: 'Black' } },
      { variantOption: { name: 'Size', value: 'XL' } },
    ])
    for (const value of ['', ' ', 'x'.repeat(101), 'Navy\n', 'Bla\u007fck']) {
      expect(() => toShopifyCollectionFilters({ page: 1, sort: 'featured', specs: { 5: [value] } })).toThrow('Invalid collection specification value')
    }
    expect(() => toShopifyCollectionFilters({ page: 1, sort: 'featured', specs: { 7: ['Sand'] } })).toThrow('Unknown collection specification')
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
