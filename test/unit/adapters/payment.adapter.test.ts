import { describe, expect, it } from 'vitest'
import { mapPaymentSession, mapPaymentStatus } from '../../../services/adapters/payment.adapter'

describe('payment adapter', () => {
  it('maps a bare PayPal checkout id into a normalized payment session', () => {
    expect(mapPaymentSession('15L76073V2062835S', 'paypal')).toEqual({
      provider: 'paypal',
      mode: 'express',
      paymentId: '15L76073V2062835S',
      orderCode: '',
      redirectUrl: '',
      clientSecret: '',
      status: 'created',
      mock: false,
    })
  })

  it('maps Stripe client secret response shapes', () => {
    expect(mapPaymentSession({
      msg: 'Success',
      data: {
        csClientSecret: 'cs_test_secret',
        piClientSecret: 'pi_test_secret',
        stripeId: 'pi_123',
        orderCode: 'SEC-123',
      },
    }, 'stripe')).toMatchObject({
      provider: 'stripe',
      mode: 'express',
      paymentId: 'pi_123',
      orderCode: 'SEC-123',
      clientSecret: 'pi_test_secret',
      sessionClientSecret: 'cs_test_secret',
      status: 'created',
    })
  })

  it('maps gateway status responses to stable fields', () => {
    expect(mapPaymentStatus({
      msg: null,
      data: {
        status: 'succeeded',
        amount: 12900,
        currency: 'usd',
        created: '2026-06-30T10:00:00Z',
      },
    }, 'stripe')).toEqual({
      provider: 'stripe',
      status: 'succeeded',
      orderNumber: '',
      email: '',
      amount: 12900,
      currency: 'USD',
      createdAt: '2026-06-30T10:00:00Z',
      mock: false,
    })
  })
})
