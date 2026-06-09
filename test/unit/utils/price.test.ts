import { describe, it, expect } from 'vitest'
import { formatPrice, formatPriceLabel } from '../../../utils/price'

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

describe('formatPriceLabel', () => {
  it('renders brand format "CURRENCY amount"', () => {
    expect(formatPriceLabel(380, 'HKD')).toBe('HKD 380')
  })
  it('defaults currency to USD', () => {
    expect(formatPriceLabel(49)).toBe('USD 49')
  })
})
