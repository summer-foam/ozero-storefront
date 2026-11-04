import { describe, expect, it } from 'vitest'
import { getVipEnglishPath } from '../../../utils/vip-language'
import { isVipCampaignPath } from '../../../config/vip-campaign'
import { isIndexableStorefrontPath, storefrontResponseHeaders, filterStorefrontAlternatives } from '../../../utils/storefront-seo'

describe('VIP campaign language', () => {
  it.each([
    ['/private/aramco-shenzhen', '/private/aramco-shenzhen'],
    ['/private/aramco-shenzhen/boutique', '/private/aramco-shenzhen/boutique'],
    ['/ko/private/aramco-shenzhen', '/private/aramco-shenzhen'],
    ['/ko/private/aramco-shenzhen/boutique', '/private/aramco-shenzhen/boutique'],
    ['/ja/private/aramco-shenzhen/boutique', '/private/aramco-shenzhen/boutique'],
  ])('opens %s in English at %s', (path, expected) => {
    expect(getVipEnglishPath(path)).toBe(expected)
  })
})
describe('VIP campaign indexing policy', () => {
  it.each(['/private/aramco-shenzhen', '/private/aramco-shenzhen/boutique', '/ko/private/aramco-shenzhen', '/ja/private/aramco-shenzhen/boutique'])('never indexes %s', (path) => {
    expect(isVipCampaignPath(path)).toBe(true)
    expect(isIndexableStorefrontPath(path)).toBe(false)
    expect(storefrontResponseHeaders(path)['X-Robots-Tag']).toContain('noindex')
    expect(storefrontResponseHeaders(path + '.md')['X-Robots-Tag']).toContain('noindex')
    expect(filterStorefrontAlternatives([{ rel: 'alternate', hreflang: 'en', href: path }], path)).toEqual([])
  })
  it.each(['/product/ozero-aramco-shenzhen-test-glove', '/ko/product/ozero-aramco-shenzhen-test-glove', '/product/ozero-td-005-private-golf-glove', '/ko/product/ozero-td-005-private-golf-glove', '/ja/product/ozero-td-005-private-golf-glove'])('also excludes the standard private-product URL %s', (path) => {
    expect(isIndexableStorefrontPath(path)).toBe(false)
    expect(storefrontResponseHeaders(path)['X-Robots-Tag']).toContain('noindex')
  })
  it('keeps ordinary store routes unchanged', () => {
    expect(isVipCampaignPath('/private/aramco-shenzhen-other')).toBe(false)
    expect(isIndexableStorefrontPath('/product/ordinary-glove')).toBe(true)
    expect(storefrontResponseHeaders('/product/ordinary-glove')).toEqual({})
  })
})
