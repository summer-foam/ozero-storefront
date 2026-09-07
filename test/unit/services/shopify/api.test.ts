import { describe, expect, it } from 'vitest'
import { toShopifyLanguageCode } from '../../../../services/api/shopify'

describe('Shopify storefront API helpers', () => {
  it('converts storefront locale tags into Storefront API language codes', () => {
    expect(toShopifyLanguageCode('en-US')).toBe('EN')
    expect(toShopifyLanguageCode('ja-JP')).toBe('JA')
    expect(toShopifyLanguageCode('zh-CN')).toBe('ZH_CN')
  })

  it('uses English for an empty or malformed language value', () => {
    expect(toShopifyLanguageCode('')).toBe('EN')
    expect(toShopifyLanguageCode('not a language')).toBe('EN')
  })
})
