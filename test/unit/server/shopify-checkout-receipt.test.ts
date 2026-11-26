import { describe, expect, it, vi } from 'vitest'
import {
  CHECKOUT_RECEIPT_RETRY_MS,
  createSignedReceiptCookieValue,
  parseCheckoutReceiptVerifyInput,
  verifyCheckoutReceiptOrder,
  verifySignedReceiptCookieValue,
} from '~~/server/utils/shopify/checkout-receipt'
import type { ShopifyAdminClient } from '~~/server/utils/shopify/admin'

const secret = 'test-signing-secret-with-enough-entropy-1234'
const now = Date.parse('2026-11-26T12:00:00Z')

const adminOrder = {
  id: 'gid://shopify/Order/9001',
  name: '#1099',
  email: 'buyer@example.com',
  createdAt: '2026-11-26T11:58:00Z',
  cancelledAt: null,
  displayFinancialStatus: 'PAID',
  displayFulfillmentStatus: 'UNFULFILLED',
  presentmentCurrencyCode: 'USD',
  taxesIncluded: false,
  currentSubtotalPriceSet: { presentmentMoney: { amount: '58.00', currencyCode: 'USD' } },
  currentTotalDiscountsSet: { presentmentMoney: { amount: '8.00', currencyCode: 'USD' } },
  currentShippingPriceSet: { presentmentMoney: { amount: '10.00', currencyCode: 'USD' } },
  currentTotalTaxSet: { presentmentMoney: { amount: '4.00', currencyCode: 'USD' } },
  currentTotalPriceSet: { presentmentMoney: { amount: '64.00', currencyCode: 'USD' } },
  lineItems: {
    nodes: [{
      id: 'gid://shopify/LineItem/1',
      title: 'OZERO Thermal Gloves',
      variantTitle: 'Black / L',
      quantity: 2,
      currentQuantity: 2,
      originalUnitPriceSet: { presentmentMoney: { amount: '29.00', currencyCode: 'USD' } },
      image: { url: 'https://cdn.shopify.com/gloves.jpg' },
    }],
    pageInfo: { hasNextPage: false, endCursor: null },
  },
  fulfillmentsCount: { count: 0, precision: 'EXACT' },
  fulfillments: [],
}

describe('checkout receipt verification & signed cookie', () => {
  it('signs and verifies receipt cookies, rejecting tampered or expired values', () => {
    const token = createSignedReceiptCookieValue(
      { orderId: 'gid://shopify/Order/9001', orderNumber: '#1099', email: 'buyer@example.com', exp: now + 60_000 },
      secret,
    )

    expect(verifySignedReceiptCookieValue(token, secret, now)).toEqual({
      orderId: 'gid://shopify/Order/9001',
      orderNumber: '#1099',
      email: 'buyer@example.com',
      exp: now + 60_000,
    })

    // Tampered token fails verification.
    expect(verifySignedReceiptCookieValue(`${token}x`, secret, now)).toBeNull()
    // Expired token fails verification.
    expect(verifySignedReceiptCookieValue(token, secret, now + 60_001)).toBeNull()
    // Wrong secret fails verification.
    expect(verifySignedReceiptCookieValue(token, 'another-secret-with-enough-entropy', now)).toBeNull()
  })

  it('rejects malformed order IDs before hitting Shopify Admin API', () => {
    expect(() => parseCheckoutReceiptVerifyInput({ orderId: '1234', email: 'buyer@example.com' })).toThrow()
    expect(() => parseCheckoutReceiptVerifyInput({ orderId: 'gid://shopify/Order/9001', email: 'not-an-email' })).toThrow()
  })

  it('verifies order ownership via Admin API and returns redacted shipping summary', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce({ order: { id: adminOrder.id, name: adminOrder.name, email: adminOrder.email, createdAt: adminOrder.createdAt } })
      .mockResolvedValueOnce({ order: adminOrder })
      .mockResolvedValueOnce({
        order: {
          id: adminOrder.id,
          shippingAddress: { city: 'New York', provinceCode: 'NY', countryCodeV2: 'US' },
        },
      })
    const admin: ShopifyAdminClient = { request }

    const response = await verifyCheckoutReceiptOrder(
      { orderId: adminOrder.id, orderNumber: '#1099', email: 'buyer@example.com' },
      admin,
      now,
      { allowPendingOnNotFound: true },
    )

    expect(response.status).toBe('verified')
    expect(response.receipt?.verified).toBe(true)
    expect(response.receipt?.order).toMatchObject({
      number: '#1099',
      paymentStatus: 'paid',
      fulfillmentStatus: 'unfulfilled',
      currency: 'USD',
      totals: { subtotal: '58.00', discount: '8.00', shipping: '10.00', tax: '4.00', total: '64.00' },
    })
    expect(response.receipt?.shippingSummary).toEqual({ city: 'New York', provinceCode: 'NY', countryCode: 'US' })
  })

  it('returns pending with retryAfterMs when newly created order is not yet visible in Admin API', async () => {
    const request = vi.fn().mockResolvedValueOnce({ order: null })
    const admin: ShopifyAdminClient = { request }

    const response = await verifyCheckoutReceiptOrder(
      { orderId: 'gid://shopify/Order/9999', orderNumber: '#1100', email: 'buyer@example.com' },
      admin,
      now,
      { allowPendingOnNotFound: true },
    )

    expect(response).toEqual({
      status: 'pending',
      receipt: null,
      retryAfterMs: CHECKOUT_RECEIPT_RETRY_MS,
    })
  })
})
