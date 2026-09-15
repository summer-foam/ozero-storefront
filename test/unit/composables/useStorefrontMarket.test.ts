// @vitest-environment nuxt

import { describe, expect, it } from 'vitest'
import { useStorefrontMarket } from '../../../composables/useStorefrontMarket'

describe('useStorefrontMarket', () => {
  it('exposes the active market as the single locale, currency, country, and checkout decision', () => {
    const locale = ref('ja')
    const storefront = useStorefrontMarket(locale)

    expect(storefront.market.value).toMatchObject({
      locale: 'ja',
      language: 'ja-JP',
      countryCode: 'JP',
      currency: 'USD',
      checkoutEnabled: false,
    })
    expect(storefront.cacheKey('home')).toBe('home:JP:ja-JP:USD')

    locale.value = 'en'
    expect(storefront.market.value.checkoutEnabled).toBe(true)
    expect(storefront.cacheKey('home')).toBe('home:US:en-US:USD')
  })
})
