import { describe, expect, it } from 'vitest'
import {
  buildMockCheckoutCreateResponse,
  buildMockExpressPaymentResponse,
  buildMockPaymentStatusResponse,
} from '../../../server/utils/checkout-payment-contracts'

describe('checkout and payment server contracts', () => {
  it('builds a mock checkout create response with a stable order code', () => {
    const result = buildMockCheckoutCreateResponse({
      email: 'shopper@example.com',
      provider: 'stripe',
      total: 128,
    })

    expect(result).toMatchObject({
      ok: true,
      order: {
        email: 'shopper@example.com',
        paymentProvider: 'stripe',
        total: 128,
        mock: true,
      },
    })
    expect(result.order.orderNumber).toMatch(/^MOCK-/)
    expect(result.order.securityCode).toMatch(/^SEC-/)
  })

  it('builds provider-specific express payment sessions', () => {
    expect(buildMockExpressPaymentResponse({
      provider: 'paypal',
      email: 'shopper@example.com',
      amount: 128,
      currency: 'USD',
    })).toMatchObject({
      provider: 'paypal',
      mode: 'express',
      status: 'created',
      mock: true,
    })

    expect(buildMockExpressPaymentResponse({
      provider: 'stripe',
      email: 'shopper@example.com',
      amount: 128,
      currency: 'USD',
    })).toMatchObject({
      provider: 'stripe',
      mode: 'express',
      clientSecret: 'mock_stripe_client_secret',
      status: 'created',
      mock: true,
    })
  })

  it('builds a stable mock payment status response', () => {
    expect(buildMockPaymentStatusResponse({
      provider: 'stripe',
      paymentId: 'pi_mock',
      orderNumber: 'MOCK-123',
    })).toMatchObject({
      provider: 'stripe',
      paymentId: 'pi_mock',
      orderNumber: 'MOCK-123',
      status: 'succeeded',
      mock: true,
    })
  })

  it('can build local checkout/payment contracts without forcing mock mode', () => {
    expect(buildMockCheckoutCreateResponse({
      email: 'shopper@example.com',
      provider: 'stripe',
      total: 128,
      mock: false,
    }).order).toMatchObject({
      mock: false,
    })

    expect(buildMockExpressPaymentResponse({
      provider: 'paypal',
      email: 'shopper@example.com',
      amount: 128,
      currency: 'USD',
      mock: false,
    })).toMatchObject({
      mock: false,
    })

    expect(buildMockPaymentStatusResponse({
      provider: 'stripe',
      paymentId: 'pi_mock',
      orderNumber: 'OE26070101',
      mock: false,
    })).toMatchObject({
      mock: false,
    })
  })
})
