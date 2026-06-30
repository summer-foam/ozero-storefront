import { describe, expect, it } from 'vitest'
import { buildSearchPath, normalizeSearchKeyword } from '../../../utils/search'

describe('search route helpers', () => {
  it('normalizes empty search terms to the search landing route', () => {
    expect(normalizeSearchKeyword('   ')).toBe('')
    expect(buildSearchPath('   ')).toBe('/search')
  })

  it('encodes non-empty keywords as dynamic search routes', () => {
    expect(normalizeSearchKeyword(' winter gloves ')).toBe('winter gloves')
    expect(buildSearchPath(' winter gloves ')).toBe('/search/winter%20gloves')
  })
})
