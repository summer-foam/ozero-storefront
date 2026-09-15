import { describe, expect, it } from 'vitest'
import {
  DEFAULT_STOREFRONT_LOCALE,
  ENABLED_STOREFRONT_MARKETS,
  STOREFRONT_I18N_LOCALES,
  STOREFRONT_MARKETS,
  findEnabledStorefrontMarket,
  getStorefrontMarket,
  localeCodeFromPath,
  localizeStorefrontPath,
} from '../../../config/storefront-markets'

describe('storefront markets', () => {
  it('supports only the three phase-one routes and uses USD', () => {
    expect(DEFAULT_STOREFRONT_LOCALE).toBe('en')
    expect(ENABLED_STOREFRONT_MARKETS.map(market => [market.countryCode, market.locale, market.currency])).toEqual([
      ['US', 'en', 'USD'], ['JP', 'ja', 'USD'], ['KR', 'ko', 'USD'],
    ])
    expect(STOREFRONT_MARKETS.filter(market => !market.enabled).every(market => !market.checkoutEnabled)).toBe(true)
  })

  it('falls back to the English market for unknown locale values', () => {
    expect(getStorefrontMarket('ja').currency).toBe('USD')
    expect(getStorefrontMarket('unsupported').locale).toBe('en')
  })

  it('rejects unknown and configured-but-disabled locales at public boundaries', () => {
    expect(findEnabledStorefrontMarket('ja')?.currency).toBe('USD')
    expect(findEnabledStorefrontMarket('en-GB')).toBeUndefined()
    expect(findEnabledStorefrontMarket('ko')?.countryCode).toBe('KR')
  })

  it('exposes catalogs only for enabled locales', () => {
    expect(STOREFRONT_I18N_LOCALES).toEqual([
      {
        code: 'en',
        name: 'English',
        language: 'en-US',
        files: ['en/common.json', 'en/commerce.json', 'en/account.json', 'en/content.json', 'en/copy.json'],
      },
      {
        code: 'ja',
        name: '日本語',
        language: 'ja-JP',
        files: ['ja/common.json', 'ja/commerce.json', 'ja/account.json', 'ja/content.json', 'ja/copy.json'],
      },
      { code: 'ko', name: '한국어', language: 'ko-KR', files: ['ko/common.json', 'ko/commerce.json', 'ko/account.json', 'ko/content.json', 'ko/copy.json'] },
    ])
  })

  it('resolves locale codes from prefixed and unprefixed paths', () => {
    expect(localeCodeFromPath('/ja/product/alpine-glove')).toBe('ja')
    expect(localeCodeFromPath('/en-GB?source=email')).toBe('en')
    expect(localeCodeFromPath('/product/alpine-glove')).toBe('en')
  })

  it('adds exactly one locale prefix while preserving query strings and hashes', () => {
    expect(localizeStorefrontPath('/account?next=orders#top', 'ja')).toBe('/ja/account?next=orders#top')
    expect(localizeStorefrontPath('/ja/account', 'ja')).toBe('/ja/account')
    expect(localizeStorefrontPath('/ja/account', 'en')).toBe('/account')
    expect(localizeStorefrontPath('/account', 'en-GB')).toBe('/account')
  })
})
