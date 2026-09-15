import { describe, expect, it } from 'vitest'
import { storefrontResponseHeaders } from '../../../utils/storefront-seo'

describe('storefront representation response policy', () => {
  it.each(['/cart', '/cart.md', '/ko/cart.md', '/ja/account/index.md', '/ko/checkout/return.md'])('keeps %s private in every representation', (path) => {
    expect(storefrontResponseHeaders(path)).toEqual({
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    })
  })
  it.each(['/ko', '/ko.md', '/ja/index.md', '/ko/product/glove.md'])('keeps preview %s out of indexes', (path) => {
    expect(storefrontResponseHeaders(path)).toEqual({ 'X-Robots-Tag': 'noindex, follow' })
  })
  it.each(['/', '/index.md', '/product/glove.md', '/api/shopify/cart'])('preserves the existing public/API policy for %s', (path) => {
    expect(storefrontResponseHeaders(path)).toEqual({})
  })
})
