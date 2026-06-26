import { describe, it, expect } from 'vitest'
import { mapSpecData } from '../../../services/adapters/spec.adapter'

describe('mapSpecData', () => {
  it('maps specVMs to facets and carries maxPrice', () => {
    const data = mapSpecData({
      maxPrice: 199,
      specVMs: [
        { id: 5, name: 'Color', specValues: [
          { id: 11, name: 'Black', value: '#1a1a1a', type: 1 },
          { id: 12, name: 'Sand', value: '/swatch.jpg', type: 0 },
        ] },
        { id: 6, name: 'Size', specValues: [{ id: 20, name: 'M', value: 'M', type: 2 }] },
      ],
    })
    expect(data.maxPrice).toBe(199)
    expect(data.facets).toHaveLength(2)
    expect(data.facets[0]).toEqual({
      id: '5',
      name: 'Color',
      values: [
        { id: '11', label: 'Black', swatch: '#1a1a1a', type: 1 },
        { id: '12', label: 'Sand', swatch: '/swatch.jpg', type: 0 },
      ],
    })
  })
  it('returns safe defaults for missing input', () => {
    expect(mapSpecData(undefined)).toEqual({ facets: [], maxPrice: 0 })
    expect(mapSpecData({ specVMs: [{ id: 1, name: 'X' }] }).facets[0].values).toEqual([])
  })
})
