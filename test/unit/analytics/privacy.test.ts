import { describe, expect, it } from 'vitest'
import { isClarityMaskedPath, sanitizePage, sanitizeSearchTerm, toGoogleConsent } from '../../../services/analytics/privacy'

describe('analytics privacy boundary', () => {
  it('removes personal search paths, query values and titles', () => {
    const page = sanitizePage({ url: 'https://www.ozero.com/ja/search/alice%40example.com?token=secret#key', title: 'alice@example.com', referrer: 'https://other.test/orders/123?email=alice@example.com' })
    expect(page.location).toBe('https://www.ozero.com/ja/search')
    expect(page.title).toBe('Search')
    expect(page.referrer).toBe('https://other.test/')
    expect(JSON.stringify(page)).not.toMatch(/alice|secret|123/)
  })
  it.each(['/account/orders/123', '/ja/orders/track', '/auth/callback', '/payment/success', '/shopify/account-requests', '/login', '/ja/register'])('blocks private route %s', path => {
    expect(sanitizePage({ url: `https://www.ozero.com${path}?code=secret`, title: 'Private', referrer: '' }).trackable).toBe(false)
  })
  it('does not allow arbitrary paths or malformed URLs', () => {
    expect(sanitizePage({ url: 'javascript:alert(1)', title: '', referrer: '' }).trackable).toBe(false)
    expect(sanitizePage({ url: 'https://www.ozero.com/random/alice@example.com', title: '', referrer: '' }).trackable).toBe(false)
  })
  it('preserves approved campaign parameters only after marketing permission', () => {
    const input = { url: 'https://www.ozero.com/product/gloves?utm_source=google&utm_campaign=winter&token=secret', title: 'Gloves', referrer: '' }
    expect(sanitizePage(input).location).toBe('https://www.ozero.com/product/gloves')
    expect(sanitizePage({ ...input, allowAttribution: true }).location).toBe('https://www.ozero.com/product/gloves?utm_source=google&utm_campaign=winter')
  })
  it('preserves AppLovin click attribution parameters (aleid, alart) only when allowAttribution is true and rejects malformed values', () => {
    const input = {
      url: 'https://www.ozero.com/product/gloves?aleid=abc_123-XYZ.9&alart=rt~456*ok&token=secret',
      title: 'Gloves',
      referrer: '',
    }
    expect(sanitizePage(input).location).toBe('https://www.ozero.com/product/gloves')
    expect(sanitizePage({ ...input, allowAttribution: false }).location).toBe('https://www.ozero.com/product/gloves')
    const allowedPage = sanitizePage({ ...input, allowAttribution: true })
    expect(allowedPage.location).toBe('https://www.ozero.com/product/gloves?aleid=abc_123-XYZ.9&alart=rt%7E456*ok')
    const allowedParams = new URL(allowedPage.location).searchParams
    expect(allowedParams.get('aleid')).toBe('abc_123-XYZ.9')
    expect(allowedParams.get('alart')).toBe('rt~456*ok')

    const malformed = {
      url: `https://www.ozero.com/product/gloves?aleid=${encodeURIComponent('bad value;inject')}&alart=${'a'.repeat(2049)}`,
      title: 'Gloves',
      referrer: '',
      allowAttribution: true,
    }
    expect(sanitizePage(malformed).location).toBe('https://www.ozero.com/product/gloves')
    expect(sanitizePage({ url: 'https://www.ozero.com/product/gloves?aleid=&alart=user@example.com', title: 'Gloves', referrer: '', allowAttribution: true }).location).toBe('https://www.ozero.com/product/gloves')
  })
  it.each(['alice@example.com', '+1 202 555 0100', 'https://example.com/token', 'a'.repeat(101), 'token=private'])('drops sensitive search %s', term => {
    expect(sanitizeSearchTerm(term)).toBeNull()
  })
  it('retains a normal product search', () => expect(sanitizeSearchTerm('  winter   gloves ')).toBe('winter gloves'))
  it('does not infer ad permission from analytics or bypass a data-sharing opt-out', () => {
    expect(toGoogleConsent({ ready: true, analytics: true, marketing: false, saleOfData: false })).toEqual({ analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
    expect(toGoogleConsent({ ready: true, analytics: false, marketing: true, saleOfData: false }).ad_personalization).toBe('denied')
    expect(Object.values(toGoogleConsent({ ready: false, analytics: true, marketing: true, saleOfData: true }))).toEqual(['denied', 'denied', 'denied', 'denied'])
  })
  it.each([
    '/account',
    '/account/orders/123',
    '/ja/account/address-book',
    '/ko/orders/track?order=1001',
    '/auth/callback',
    '/login',
    '/ja/register',
    '/forgot-password',
    '/payment/success',
    '/shopify/account-requests',
    '/checkout/complete',
    '/private/aramco-shenzhen',
    '/%E0%A4%A',
  ])('masks Clarity on private or malformed route %s', path => {
    expect(isClarityMaskedPath(path)).toBe(true)
  })
  it.each([
    '/',
    '/ja',
    '/ko',
    '/collections/all',
    '/product/winter-gloves',
    '/best-sellers',
    '/new-arrivals',
    '/search/gloves',
    '/cart',
    '/size-guide',
    '/about',
    '/contact',
    '/policies/privacy',
  ])('keeps Clarity unmasked on public storefront route %s', path => {
    expect(isClarityMaskedPath(path)).toBe(false)
  })
})
