import { describe, it, expect } from 'vitest'
import { formatPrice } from '../../../utils/price'

describe('formatPrice', () => {
  it('formats USD by default', () => {
    expect(formatPrice(1234.5)).toBe('$1,234.50')
  })

  it('respects an explicit currency', () => {
    expect(formatPrice(10, 'EUR')).toBe('€10.00')
  })

  it('formats zero', () => {
    expect(formatPrice(0)).toBe('$0.00')
  })
})
