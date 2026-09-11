import { describe, expect, it } from 'vitest'
import { legacyCommerceRedirect } from '../../../config/legacy-commerce'

describe('retired commerce compatibility', () => {
  it.each([
    ['/checkout', '/cart'], ['/checkout/?redirect=https://evil.test', '/cart'],
    ['/ja/checkout?step=payment', '/ja/cart'], ['/ja/checkout/', '/ja/cart'],
    ['/orders', '/orders/track'], ['/ja/orders/', '/ja/orders/track'],
    ['/orders/REAL-1?email=private', '/orders/REAL-1'], ['/ja/orders/track?orderNumber=1001&email=private', '/ja/orders/track?orderNumber=1001'],
  ])('maps %s to a fixed safe destination', (path, target) => expect(legacyCommerceRedirect(path)).toBe(target))
  it.each(['/orders/track', '/orders/1001', '/ja/orders/123', '/ja/orders/track', '/account/orders', '/ja/account/orders', '/payment/success', '/checkout-other', '/api/shopify/checkout'])('keeps %s on its own route', path => expect(legacyCommerceRedirect(path)).toBeNull())
})
