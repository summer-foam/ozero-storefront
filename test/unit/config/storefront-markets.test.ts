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
  it('configures the five inherited Tarbo markets while publishing only US and Japan', () => {
    expect(DEFAULT_STOREFRONT_LOCALE).toBe('en')
    expect(STOREFRONT_MARKETS).toEqual([
      {
        locale: 'en',
        language: 'en-US',
        countryCode: 'US',
        name: 'English',
        nativeName: 'English',
        currency: 'USD',
        enabled: true,
        checkoutEnabled: true,
      },
      {
        locale: 'ja',
        language: 'ja-JP',
        countryCode: 'JP',
        name: 'Japanese',
        nativeName: '日本語',
        currency: 'JPY',
        enabled: true,
        checkoutEnabled: false,
      },
      {
        locale: 'en-GB',
        language: 'en-GB',
        countryCode: 'GB',
        name: 'English (United Kingdom)',
        nativeName: 'English (UK)',
        currency: 'GBP',
        enabled: false,
        checkoutEnabled: false,
      },
      {
        locale: 'es',
        language: 'es-MX',
        countryCode: 'MX',
        name: 'Spanish',
        nativeName: 'Español',
        currency: 'MXN',
        enabled: false,
        checkoutEnabled: false,
      },
      {
        locale: 'en-CA',
        language: 'en-CA',
        countryCode: 'CA',
        name: 'English (Canada)',
        nativeName: 'English (Canada)',
        currency: 'CAD',
        enabled: false,
        checkoutEnabled: false,
      },
    ])

    expect(ENABLED_STOREFRONT_MARKETS.map(market => market.locale)).toEqual(['en', 'ja'])
  })

  it('falls back to the English market for unknown locale values', () => {
    expect(getStorefrontMarket('ja').currency).toBe('JPY')
    expect(getStorefrontMarket('unsupported').locale).toBe('en')
  })

  it('rejects unknown and configured-but-disabled locales at public boundaries', () => {
    expect(findEnabledStorefrontMarket('ja')?.currency).toBe('JPY')
    expect(findEnabledStorefrontMarket('en-GB')).toBeUndefined()
    expect(findEnabledStorefrontMarket('ko')).toBeUndefined()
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
