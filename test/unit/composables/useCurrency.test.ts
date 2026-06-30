// @vitest-environment nuxt

import { beforeEach, describe, expect, it } from 'vitest'
import { useCurrency } from '../../../composables/useCurrency'

describe('useCurrency', () => {
  beforeEach(() => {
    document.cookie = 'ozero_currency=; Max-Age=0; path=/'
  })

  it('defaults to the USD display currency', () => {
    const { currency } = useCurrency()

    expect(currency.value).toBe('USD')
  })

  it('normalizes and persists a selected currency code', () => {
    const { currency, setCurrency } = useCurrency()

    setCurrency(' eur ')

    expect(currency.value).toBe('EUR')
  })

  it('formats with the selected currency unless a per-call currency is supplied', () => {
    const { format, setCurrency } = useCurrency()
    setCurrency('eur')

    expect(format(12)).toBe('€12.00')
    expect(format(12, 'USD')).toBe('$12.00')
  })
})
