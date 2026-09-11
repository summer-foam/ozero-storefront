import { describe, it, expect } from 'vitest'
import { parseFilters, filtersToQuery, filtersToBody, sortByValue, DEFAULT_SORT } from '../../../utils/collection-filters'
import type { SortKey } from '../../../types/collection'

describe('parseFilters', () => {
  it('preserves decimal prices used by Shopify and rejects reversed ranges', () => {
    expect(parseFilters({ price: '12.50-87.25' })).toMatchObject({ minPrice: 12.5, maxPrice: 87.25 })
    expect(parseFilters({ price: '-87.25' })).toMatchObject({ maxPrice: 87.25 })
    expect(parseFilters({ price: '80-10' }).minPrice).toBeUndefined()
  })
  it('returns defaults for empty query', () => {
    expect(parseFilters({})).toEqual({ sort: DEFAULT_SORT, page: 1, specs: {} })
  })
  it('parses supported sort, page and price range', () => {
    const f = parseFilters({ sort: 'newest', page: '3', price: '10-80' })
    expect(f.sort).toBe('newest')
    expect(f.page).toBe(3)
    expect(f.minPrice).toBe(10)
    expect(f.maxPrice).toBe(80)
  })
  it('parses one-sided price ranges without inventing the missing bound', () => {
    expect(parseFilters({ price: '10-' })).toMatchObject({ minPrice: 10, maxPrice: undefined })
    expect(parseFilters({ price: '-80' })).toMatchObject({ minPrice: undefined, maxPrice: 80 })
  })
  it('falls back to defaults for invalid sort/page', () => {
    const f = parseFilters({ sort: 'bogus', page: 'x' })
    expect(f.sort).toBe(DEFAULT_SORT)
    expect(f.page).toBe(1)
  })
  it('falls back to Featured for removed price-sort URLs', () => {
    expect(parseFilters({ sort: 'price-asc' }).sort).toBe('featured')
    expect(parseFilters({ sort: 'price-desc' }).sort).toBe('featured')
  })
  it('parses spec_<id> multi-select values', () => {
    const f = parseFilters({ spec_5: '11,12', spec_6: '20' })
    expect(f.specs).toEqual({ '5': ['11', '12'], '6': ['20'] })
  })
  it('parses the in-stock availability filter', () => {
    expect(parseFilters({ availability: 'in-stock' })).toEqual({
      sort: DEFAULT_SORT,
      page: 1,
      specs: {},
      inStockOnly: true,
    })
  })
})

describe('filtersToQuery', () => {
  it('omits defaults and serialises specs + price', () => {
    const q = filtersToQuery({ sort: 'newest', page: 2, minPrice: 10, maxPrice: 80, specs: { '5': ['11', '12'] } })
    expect(q).toEqual({ sort: 'newest', page: '2', price: '10-80', spec_5: '11,12' })
  })
  it('serialises the in-stock availability filter', () => {
    const q = filtersToQuery({ sort: 'featured', page: 1, specs: {}, inStockOnly: true })
    expect(q).toEqual({ availability: 'in-stock' })
  })
  it('serialises one-sided price ranges', () => {
    expect(filtersToQuery({ sort: 'featured', page: 1, minPrice: 10, specs: {} })).toEqual({ price: '10-' })
    expect(filtersToQuery({ sort: 'featured', page: 1, maxPrice: 80, specs: {} })).toEqual({ price: '-80' })
  })
  it('drops the page key when page is 1', () => {
    expect(filtersToQuery({ sort: 'featured', page: 1, specs: {} })).toEqual({})
  })
})

describe('sortByValue', () => {
  it('maps the three Tarbo storefront sorts to their live backend integers', () => {
    expect(sortByValue('featured')).toBe(2)
    expect(sortByValue('best-selling')).toBe(0)
    expect(sortByValue('newest')).toBe(1)
  })
  it('falls back to Featured for an unexpected runtime value', () => {
    expect(sortByValue('unsupported' as SortKey)).toBe(2)
  })
})

describe('filtersToBody', () => {
  it('builds the GetCategroysProduct body for a given page', () => {
    const body = filtersToBody(
      { sort: 'best-selling', page: 1, minPrice: 10, maxPrice: 80, specs: { '5': ['11', '12'] } },
      'winter-gloves', 12, 2,
    )
    expect(body).toEqual({
      page: { pageIndex: 2, pageSize: 12 },
      keyName: 'winter-gloves',
      minPrice: 10,
      maxPrice: 80,
      sortBy: 0,
      specList: [{ id: 5, valueIds: ['11', '12'] }],
    })
  })
  it('defaults price bounds to 0 when no price filter is set', () => {
    const body = filtersToBody({ sort: 'featured', page: 1, specs: {} }, 'winter-gloves', 12, 1)
    expect(body).toMatchObject({ minPrice: 0, maxPrice: 0, sortBy: 2, specList: [] })
  })
})
