import { describe, expect, it } from 'vitest'
import { marketSwitchPath } from '~~/utils/market-path'
import { filterStorefrontAlternatives, isIndexableStorefrontPath } from '~~/utils/storefront-seo'

describe('market route and SEO boundaries', () => {
  it('preserves a product variant and attribution but removes old collection state', () => {
    expect(marketSwitchPath('/ja/collections/gloves?spec_5=11&availability=in-stock&page=2&after=cursor&variant=123&utm_source=email#top', 'ko'))
      .toBe('/ko/collections/gloves?variant=123&utm_source=email#top')
  })
  it('does not index previews or private routes', () => {
    for (const path of ['/ko', '/ja/product/glove', '/cart', '/account/orders', '/ko/checkout/complete']) expect(isIndexableStorefrontPath(path)).toBe(false)
    expect(isIndexableStorefrontPath('/product/glove')).toBe(true)
  })
  it('never manufactures cross-market product alternatives from configured locales', () => {
    const links = [{ rel: 'canonical', href: '/product/glove' }, { rel: 'alternate', hreflang: 'ja-JP', href: '/ja/product/glove' }]
    expect(filterStorefrontAlternatives(links, '/product/glove', null, 'https://ozero.test')).toEqual([links[0]])
    expect(filterStorefrontAlternatives(links, '/product/glove', { path: '/product/glove', alternatives: [{ hreflang: 'en-US', href: '/product/glove' }] }, 'https://ozero.test'))
      .toEqual([links[0], { rel: 'alternate', hreflang: 'en-US', href: 'https://ozero.test/product/glove' }])
  })
})
