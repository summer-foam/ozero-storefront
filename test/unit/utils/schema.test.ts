import { describe, it, expect } from 'vitest'
import { compactObject } from '../../../utils/schema'

describe('compactObject', () => {
  it('drops undefined and null values', () => {
    expect(compactObject({ a: 1, b: undefined, c: null, d: 'x' })).toEqual({ a: 1, d: 'x' })
  })

  it('keeps falsy-but-defined values', () => {
    expect(compactObject({ a: 0, b: '', c: false })).toEqual({ a: 0, b: '', c: false })
  })

  it('returns empty object for all-empty input', () => {
    expect(compactObject({ a: undefined, b: null })).toEqual({})
  })
})
