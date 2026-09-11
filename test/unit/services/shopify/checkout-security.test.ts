import { describe, expect, it } from 'vitest'
import { getCheckoutRedirect } from '../../../../services/shopify/checkout'
import type { Cart } from '../../../../types/cart'

function cart(checkoutUrl: string): Cart {
  return { id: 'gid://shopify/Cart/1', checkoutUrl, items: [], currency: 'USD', subtotal: 1 }
}
describe('hosted checkout target', () => {
  it.each(['https://store.myshopify.com', 'https://store.myshopify.com/'])('normalizes the runtime store configuration %s', storeDomain => {
    const url = 'https://store.myshopify.com/checkouts/opaque?key=secret%2Bvalue'
    expect(getCheckoutRedirect(cart(url), storeDomain)).toBe(url)
    expect(() => getCheckoutRedirect(cart('https://other.myshopify.com/checkout'), storeDomain)).toThrow()
  })
  it.each([
    'https://evil.test/checkout', 'https://other.myshopify.com/checkout',
    'https://store.myshopify.com.evil.test/checkout', 'https://user:secret@store.myshopify.com/checkout',
    'http://store.myshopify.com/checkout', 'https://store.myshopify.com:8443/checkout',
    '//store.myshopify.com/checkout', 'https://store.myshopify.com\\@evil.test/checkout',
  ])('rejects an untrusted checkout address %s', url => {
    expect(() => getCheckoutRedirect(cart(url), 'store.myshopify.com')).toThrow()
  })
  it('preserves the Shopify URL and permits explicitly configured exact custom hosts', () => {
    const url = 'https://checkout.store.test/checkouts/opaque?key=secret%2Bvalue'
    expect(getCheckoutRedirect(cart(url), 'store.myshopify.com', 'checkout.store.test')).toBe(url)
  })
  it('does not grant trust through wildcard or URL-shaped host configuration', () => {
    expect(() => getCheckoutRedirect(cart('https://evil.myshopify.com/checkout'), 'store.myshopify.com', '*.myshopify.com')).toThrow()
    expect(() => getCheckoutRedirect(cart('https://evil.test/checkout'), '', 'https://evil.test')).toThrow()
  })
})
