import { describe, expect, it } from 'vitest'
import { ENABLED_STOREFRONT_MARKETS, localizeStorefrontPath, resolveStorefrontContext } from '~~/config/storefront-markets'

describe('Shopify storefront context', () => {
  it.each([['US', 'EN', 'en'], ['KR', 'KO', 'ko'], ['JP', 'JA', 'ja']])('resolves %s independently from display language', (country, language, locale) => {
    expect(resolveStorefrontContext({ country, language })).toMatchObject({ countryCode: country, shopifyLanguage: language, locale, currency: 'USD' })
    expect(resolveStorefrontContext({ language: locale }).countryCode).toBe(country)
    expect(resolveStorefrontContext({ country }).shopifyLanguage).toBe(language)
  })
  it('defaults only absent parameters, and rejects unsupported or mismatched input', () => {
    expect(resolveStorefrontContext({}).countryCode).toBe('US')
    for (const input of [{ country: 'CA' }, { language: 'fr' }, { country: 'KR', language: 'JA' }, { country: '' }, { country: null }, { language: ['en'] }]) {
      expect(() => resolveStorefrontContext(input)).toThrow()
    }
  })
  it('keeps unaudited translated markets out of checkout and indexing', () => {
    for (const market of ENABLED_STOREFRONT_MARKETS.filter(market => market.countryCode !== 'US')) {
      expect(market).toMatchObject({ listed: false, indexable: false, checkoutEnabled: false })
    }
  })
  it('replaces language prefixes once and preserves URL suffixes', () => {
    expect(localizeStorefrontPath('/ja/product/glove?variant=123#details', 'ko')).toBe('/ko/product/glove?variant=123#details')
    expect(localizeStorefrontPath('/ko', 'en')).toBe('/')
  })
})
