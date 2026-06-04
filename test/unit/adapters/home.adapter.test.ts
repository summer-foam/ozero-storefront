import { describe, it, expect } from 'vitest'
import { mapHomeData } from '../../../services/adapters/home.adapter'

describe('mapHomeData', () => {
  it('wraps the raw payload untouched', () => {
    const raw = { sections: [1, 2] }
    expect(mapHomeData(raw)).toEqual({ raw })
  })

  it('preserves null/undefined raw', () => {
    expect(mapHomeData(undefined)).toEqual({ raw: undefined })
    expect(mapHomeData(null)).toEqual({ raw: null })
  })
})
