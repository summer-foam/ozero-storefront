import { describe, expect, it } from 'vitest'
import { ENABLED_STOREFRONT_MARKETS, localizeStorefrontPath, resolveStorefrontContext } from '~~/config/storefront-markets'

describe('Shopify storefront context', () => {
  it.each([['US', 'EN', 'en'], ['KR', 'KO', 'ko'], ['JP', 'JA', 'ja']])('resolves %s with default language %s', (country, language, locale) => {
    expect(resolveStorefrontContext({ country, language })).toMatchObject({ countryCode: country, shopifyLanguage: language, locale, currency: 'USD' })
    expect(resolveStorefrontContext({ language: locale }).countryCode).toBe(country)
    expect(resolveStorefrontContext({ country }).shopifyLanguage).toBe(language)
  })

  it('decouples any allowed USD country from any enabled UI language', () => {
    expect(resolveStorefrontContext({ country: 'JP', language: 'EN' })).toMatchObject({
      countryCode: 'JP',
      shopifyLanguage: 'EN',
      locale: 'en',
      currency: 'USD',
    })
    expect(resolveStorefrontContext({ country: 'US', language: 'JA' })).toMatchObject({
      countryCode: 'US',
      shopifyLanguage: 'JA',
      locale: 'ja',
      currency: 'USD',
    })
    expect(resolveStorefrontContext({ country: 'CA', language: 'KO' }, { allowedCountries: ['US', 'CA'] })).toMatchObject({
      countryCode: 'CA',
      shopifyLanguage: 'KO',
      locale: 'ko',
      currency: 'USD',
    })
  })

  it('defaults only absent parameters, and rejects unsupported or malformed input', () => {
    expect(resolveStorefrontContext({}).countryCode).toBe('US')
    for (const input of [{ country: 'CA' }, { language: 'fr' }, { country: '' }, { country: null }, { language: ['en'] }]) {
      expect(() => resolveStorefrontContext(input)).toThrow()
    }
  })

  it('opens the three supported markets while keeping translated SEO under review', () => {
    expect(ENABLED_STOREFRONT_MARKETS.map(market => market.countryCode).sort()).toEqual(['JP', 'KR', 'US'])
    for (const market of ENABLED_STOREFRONT_MARKETS.filter(market => market.countryCode !== 'US')) {
      expect(market).toMatchObject({ listed: true, indexable: false, checkoutEnabled: true })
    }
  })

  it('replaces language prefixes once and preserves URL suffixes', () => {
    expect(localizeStorefrontPath('/ja/product/glove?variant=123#details', 'ko')).toBe('/ko/product/glove?variant=123#details')
    expect(localizeStorefrontPath('/ko', 'en')).toBe('/')
  })
})
