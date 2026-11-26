// @vitest-environment nuxt
import { useCookie, useState } from '#app'
import { beforeEach, describe, expect, it } from 'vitest'
import { useStorefrontMarket } from '../../../composables/useStorefrontMarket'
import { setDynamicUsdCountries } from '../../../config/storefront-markets'

describe('useStorefrontMarket', () => {
  beforeEach(() => {
    setDynamicUsdCountries(null)
    useCookie<string>('ozero_country').value = ''
    useState('storefront-usd-countries').value = [
      { isoCode: 'US', name: 'United States', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
      { isoCode: 'JP', name: 'Japan', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
      { isoCode: 'KR', name: 'South Korea', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
    ]
    useState('storefront-usd-countries-source').value = 'fallback'
  })

  it('exposes the active market as the single locale, currency, country, and checkout decision', () => {
    const locale = ref('ja')
    const storefront = useStorefrontMarket(locale)

    expect(storefront.market.value).toMatchObject({
      locale: 'ja',
      language: 'ja-JP',
      countryCode: 'JP',
      currency: 'USD',
      checkoutEnabled: true,
    })
    expect(storefront.cacheKey('home')).toBe('home:JP:ja-JP:USD')

    locale.value = 'en'
    expect(storefront.market.value.checkoutEnabled).toBe(true)
    expect(storefront.cacheKey('home')).toBe('home:US:en-US:USD')
  })

  it('persists an independent USD country across locale changes', () => {
    useState<unknown[]>('storefront-usd-countries').value = [
      { isoCode: 'US', name: 'United States', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
      { isoCode: 'CA', name: 'Canada', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
    ]
    const locale = ref('en')
    const storefront = useStorefrontMarket(locale)

    expect(storefront.setCountry('CA')).toBe(true)
    expect(storefront.countryCode.value).toBe('CA')
    expect(storefront.cacheKey('home')).toBe('home:CA:en-US:USD')

    locale.value = 'ja'
    expect(storefront.countryCode.value).toBe('CA')
    expect(storefront.language.value).toBe('ja-JP')
    expect(storefront.cacheKey('home')).toBe('home:CA:ja-JP:USD')
    expect(storefront.setCountry('ZZ')).toBe(false)
  })
})
