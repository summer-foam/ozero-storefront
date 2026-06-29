import { describe, it, expect } from 'vitest'
import { parseFilters, filtersToQuery, filtersToBody, sortByValue, DEFAULT_SORT } from '../../../utils/collection-filters'

describe('parseFilters', () => {
  it('returns defaults for empty query', () => {
    expect(parseFilters({})).toEqual({ sort: DEFAULT_SORT, page: 1, specs: {} })
  })
  it('parses sort, page and price range', () => {
    const f = parseFilters({ sort: 'price-asc', page: '3', price: '10-80' })
    expect(f.sort).toBe('price-asc')
    expect(f.page).toBe(3)
    expect(f.minPrice).toBe(10)
    expect(f.maxPrice).toBe(80)
  })
  it('falls back to defaults for invalid sort/page', () => {
    const f = parseFilters({ sort: 'bogus', page: 'x' })
    expect(f.sort).toBe(DEFAULT_SORT)
    expect(f.page).toBe(1)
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
  it('drops the page key when page is 1', () => {
    expect(filtersToQuery({ sort: 'featured', page: 1, specs: {} })).toEqual({})
  })
})

describe('sortByValue', () => {
  it('maps sort keys to backend integers', () => {
    expect(sortByValue('featured')).toBe(0)
    expect(sortByValue('price-asc')).toBe(1)
    expect(sortByValue('best-selling')).toBe(4)
  })
})

describe('filtersToBody', () => {
  it('builds the GetCategroysProduct body for a given page', () => {
    const body = filtersToBody(
      { sort: 'price-desc', page: 1, minPrice: 10, maxPrice: 80, specs: { '5': ['11', '12'] } },
      'winter-gloves', 12, 2,
    )
    expect(body).toEqual({
      page: { pageIndex: 2, pageSize: 12 },
      keyName: 'winter-gloves',
      minPrice: 10,
      maxPrice: 80,
      sortBy: 2,
      specList: [{ id: 5, valueIds: ['11', '12'] }],
    })
  })
  it('defaults price bounds to 0 when no price filter is set', () => {
    const body = filtersToBody({ sort: 'featured', page: 1, specs: {} }, 'winter-gloves', 12, 1)
    expect(body).toMatchObject({ minPrice: 0, maxPrice: 0, sortBy: 0, specList: [] })
  })
})
