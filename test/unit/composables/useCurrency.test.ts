// @vitest-environment nuxt

import { describe, expect, it } from 'vitest'
import { useCurrency } from '../../../composables/useCurrency'

describe('useCurrency', () => {
  it('derives USD from the default English market', () => {
    const { currency } = useCurrency(ref('en'))

    expect(currency.value).toBe('USD')
  })

  it('reactively derives currency from locale without exposing an independent setter', () => {
    const locale = ref('en')
    const currencyApi = useCurrency(locale)

    expect(currencyApi.currency.value).toBe('USD')
    expect('setCurrency' in currencyApi).toBe(false)

    locale.value = 'ja'
    expect(currencyApi.currency.value).toBe('USD')
  })

  it('formats with the market currency unless a per-call currency is supplied', () => {
    const { format } = useCurrency(ref('ja'))

    expect(format(12)).toBe('$12.00')
    expect(format(12, 'USD')).toBe('$12.00')
  })

  it('formats with the active storefront locale', () => {
    const locale = ref('en')
    const { format } = useCurrency(locale)

    locale.value = 'ja'
    expect(format(1234, 'JPY')).toBe('￥1,234')

    locale.value = 'en'
    expect(format(1234)).toBe('$1,234.00')
  })
})
