// @vitest-environment nuxt

import { effectScope, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCheckoutReceipt } from '~~/composables/useCheckoutReceipt'
import type { CheckoutKitReceipt, VerifiedOrderReceipt } from '~~/types/checkout-kit'

const { verifyApi, fetchSignedApi } = vi.hoisted(() => ({
  verifyApi: vi.fn(),
  fetchSignedApi: vi.fn(),
}))

vi.mock('~~/services/api/checkout-receipt', () => ({
  verifyCheckoutReceipt: (...args: unknown[]) => verifyApi(...args),
  fetchSignedCheckoutReceipt: (...args: unknown[]) => fetchSignedApi(...args),
}))

const sampleReceipt: VerifiedOrderReceipt = {
  verified: true,
  verifiedAt: '2026-11-26T12:00:00Z',
  order: {
    number: '#1099',
    createdAt: '2026-11-26T11:59:00Z',
    cancelledAt: null,
    paymentStatus: 'paid',
    fulfillmentStatus: 'unfulfilled',
    currency: 'USD',
    taxesIncluded: false,
    totals: { subtotal: '50.00', discount: '0.00', shipping: '10.00', tax: '0.00', total: '60.00' },
    items: [],
    shipments: [],
  },
  shippingSummary: { city: 'Austin', provinceCode: 'TX', countryCode: 'US' },
}

describe('useCheckoutReceipt', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    verifyApi.mockReset()
    fetchSignedApi.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('polls bounded retries on pending and resolves when verified', async () => {
    verifyApi
      .mockResolvedValueOnce({ status: 'pending', receipt: null, retryAfterMs: 1000 })
      .mockResolvedValueOnce({ status: 'verified', receipt: sampleReceipt })

    const scope = effectScope()
    const clientReceipt = ref<CheckoutKitReceipt | null>({
      label: '#1099',
      guestLookup: { orderId: 'gid://shopify/Order/9001', orderNumber: '#1099', email: 'buyer@example.com' },
    })
    const flow = scope.run(() => useCheckoutReceipt(clientReceipt))!

    await flow.verify()
    expect(flow.status.value).toBe('pending')
    expect(verifyApi).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1000)
    await nextTick()

    expect(verifyApi).toHaveBeenCalledTimes(2)
    expect(flow.status.value).toBe('verified')
    expect(flow.verifiedReceipt.value?.order.number).toBe('#1099')

    scope.stop()
  })

  it('recovers a verified receipt from the HttpOnly signed cookie on page reload', async () => {
    fetchSignedApi.mockResolvedValueOnce({ status: 'verified', receipt: sampleReceipt })

    const scope = effectScope()
    const clientReceipt = ref<CheckoutKitReceipt | null>(null)
    const flow = scope.run(() => useCheckoutReceipt(clientReceipt))!

    await flow.verify()
    expect(verifyApi).not.toHaveBeenCalled()
    expect(fetchSignedApi).toHaveBeenCalledOnce()
    expect(flow.status.value).toBe('verified')
    expect(flow.verifiedReceipt.value?.shippingSummary?.city).toBe('Austin')

    scope.stop()
  })
})
