import { describe, expect, it } from 'vitest'
import {
  buildSearchMetaDescription,
  buildSearchPath,
  normalizeSearchKeyword,
  normalizeSearchPage,
} from '../../../utils/search'

describe('search route helpers', () => {
  it('normalizes empty search terms to the search landing route', () => {
    expect(normalizeSearchKeyword('   ')).toBe('')
    expect(buildSearchPath('   ')).toBe('/search')
  })

  it('encodes non-empty keywords as dynamic search routes', () => {
    expect(normalizeSearchKeyword(' winter gloves ')).toBe('winter gloves')
    expect(buildSearchPath(' winter gloves ')).toBe('/search/winter%20gloves')
  })

  it('builds product-only SEO descriptions with and without a keyword', () => {
    expect(buildSearchMetaDescription(' winter ')).toBe('Search OZERO for winter.')
    expect(buildSearchMetaDescription('   ')).toBe('Search OZERO products.')
  })

  it('normalizes search page query values', () => {
    expect(normalizeSearchPage(undefined)).toBe(1)
    expect(normalizeSearchPage('3')).toBe(3)
    expect(normalizeSearchPage(['4', '5'])).toBe(4)
    expect(normalizeSearchPage('2.5')).toBe(1)
    expect(normalizeSearchPage('0')).toBe(1)
    expect(normalizeSearchPage('-1')).toBe(1)
    expect(normalizeSearchPage('wrong')).toBe(1)
  })
})
