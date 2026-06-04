import { describe, it, expect } from 'vitest'
import { mapCheckoutSummary } from '../../../services/adapters/checkout.adapter'

describe('mapCheckoutSummary', () => {
  it('maps the summary numbers', () => {
    expect(mapCheckoutSummary({ subtotal: 100, shipping: 8, total: 108 })).toEqual({
      subtotal: 100,
      shipping: 8,
      total: 108,
    })
  })

  it('defaults missing numbers to 0', () => {
    expect(mapCheckoutSummary(undefined)).toEqual({ subtotal: 0, shipping: 0, total: 0 })
  })
})
