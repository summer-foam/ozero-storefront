import { describe, it, expect } from 'vitest'
import { mapCategory } from '../../../services/adapters/category.adapter'

describe('mapCategory', () => {
  it('maps backend fields to the stable Category shape', () => {
    expect(mapCategory({ id: 4, keyName: 'shoes', name: 'Shoes' })).toEqual({
      id: '4',
      slug: 'shoes',
      title: 'Shoes',
    })
  })

  it('falls back through the slug and title chains', () => {
    expect(mapCategory({ id: 4, title: 'T' })).toEqual({ id: '4', slug: '4', title: 'T' })
  })

  it('returns safe defaults for empty input', () => {
    expect(mapCategory(undefined)).toEqual({ id: '', slug: '', title: '' })
  })
})
