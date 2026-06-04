import { describe, it, expect } from 'vitest'
import { isRecord } from '../../../utils/guards'

describe('isRecord', () => {
  it('accepts a plain object', () => {
    expect(isRecord({ a: 1 })).toBe(true)
  })

  it('rejects null', () => {
    expect(isRecord(null)).toBe(false)
  })

  it('rejects arrays', () => {
    expect(isRecord([1, 2])).toBe(false)
  })

  it('rejects primitives', () => {
    expect(isRecord('x')).toBe(false)
    expect(isRecord(42)).toBe(false)
  })
})
