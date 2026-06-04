import { describe, it, expect } from 'vitest'
import { mapSearchResult } from '../../../services/adapters/search.adapter'

describe('mapSearchResult', () => {
  it('passes through products and posts arrays', () => {
    const raw = { products: [{ id: 1 }], posts: [{ id: 2 }] }
    expect(mapSearchResult(raw)).toEqual({ products: [{ id: 1 }], posts: [{ id: 2 }] })
  })

  it('defaults non-array fields to empty arrays', () => {
    expect(mapSearchResult({ products: 'x' })).toEqual({ products: [], posts: [] })
    expect(mapSearchResult(undefined)).toEqual({ products: [], posts: [] })
  })
})
