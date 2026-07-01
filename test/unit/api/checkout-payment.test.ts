import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createCheckoutOrder,
  getCheckoutShippingMethods,
} from '../../../services/api/checkout'
import {
  createExpressPayment,
  getPaymentStatus,
} from '../../../services/api/payment'
import { getOrderDetail } from '../../../services/api/order'

describe('checkout and payment local api wrappers', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.unstubAllGlobals()
    fetchMock.mockReset()
    vi.stubGlobal('$fetch', fetchMock)
  })

  it('calls the local checkout create route', async () => {
    fetchMock.mockResolvedValueOnce({ ok: true })

    await expect(createCheckoutOrder({ email: 'shopper@example.com' })).resolves.toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledWith('/api/checkout/create', {
      method: 'POST',
      body: { email: 'shopper@example.com' },
    })
  })

  it('returns mock shipping methods without a gateway call', async () => {
    await expect(getCheckoutShippingMethods()).resolves.toEqual([
      expect.objectContaining({ id: 'standard', price: 0 }),
      expect.objectContaining({ id: 'express', price: 20 }),
      expect.objectContaining({ id: 'priority', price: 30 }),
    ])
  })

  it('calls the local express payment route and payment status route', async () => {
    fetchMock
      .mockResolvedValueOnce({ provider: 'paypal', paymentId: 'PAYPAL-1' })
      .mockResolvedValueOnce({ provider: 'paypal', status: 'succeeded' })

    await expect(createExpressPayment({ provider: 'paypal', amount: 128 })).resolves.toMatchObject({
      provider: 'paypal',
      paymentId: 'PAYPAL-1',
    })
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/payment/express', {
      method: 'POST',
      body: { provider: 'paypal', amount: 128 },
    })

    await expect(getPaymentStatus({ provider: 'paypal', paymentId: 'PAYPAL-1' })).resolves.toMatchObject({
      provider: 'paypal',
      status: 'succeeded',
    })
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/payment/status', {
      method: 'GET',
      query: { provider: 'paypal', paymentId: 'PAYPAL-1' },
    })
  })

  it('returns a mapped mock order detail for payment result pages', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock: true } }))

    await expect(getOrderDetail({
      orderNumber: 'OE26070101',
      email: 'shopper@example.com',
    })).resolves.toMatchObject({
      orderNumber: 'OE26070101',
      email: 'shopper@example.com',
      items: [expect.objectContaining({ title: expect.any(String) })],
      totals: expect.objectContaining({ total: expect.any(Number) }),
    })
  })
})
