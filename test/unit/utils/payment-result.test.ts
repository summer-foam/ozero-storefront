import { describe, expect, it } from 'vitest'
import {
  buildPaymentSuccessPath,
  classifyPaymentStatus,
  getPaymentFailureReason,
  parsePaymentResultQuery,
} from '../../../utils/payment-result'

describe('payment result helpers', () => {
  it('parses payment result query aliases from gateway redirects', () => {
    expect(parsePaymentResultQuery({
      orderNum: 'OE26070101',
      provider: 'paypal',
      token: 'PAYPAL-123',
      email: 'shopper@example.com',
      mock: 'true',
    })).toEqual({
      orderNumber: 'OE26070101',
      provider: 'paypal',
      paymentId: 'PAYPAL-123',
      email: 'shopper@example.com',
      mock: true,
    })

    expect(parsePaymentResultQuery({
      orderNumber: ['OE26070102'],
      payment_intent: ['pi_123'],
      provider: 'stripe',
    })).toMatchObject({
      orderNumber: 'OE26070102',
      provider: 'stripe',
      paymentId: 'pi_123',
      mock: false,
    })
  })

  it('classifies gateway status values into page states', () => {
    expect(classifyPaymentStatus('succeeded')).toBe('success')
    expect(classifyPaymentStatus('COMPLETED')).toBe('success')
    expect(classifyPaymentStatus('payment_received')).toBe('success')
    expect(classifyPaymentStatus('processing')).toBe('pending')
    expect(classifyPaymentStatus('APPROVED')).toBe('pending')
    expect(classifyPaymentStatus('requires_payment_method')).toBe('failed')
    expect(classifyPaymentStatus('DECLINED')).toBe('failed')
    expect(classifyPaymentStatus('unexpected')).toBe('unknown')
  })

  it('maps failure reason codes to safe customer-facing copy', () => {
    expect(getPaymentFailureReason('INSTRUMENT_DECLINED')).toMatchObject({
      title: 'Payment method was declined',
      recoverable: true,
    })
    expect(getPaymentFailureReason('insufficient_funds')).toMatchObject({
      title: 'Insufficient funds',
      recoverable: true,
    })
    expect(getPaymentFailureReason('authentication_required')).toMatchObject({
      title: 'Authentication was not completed',
      recoverable: true,
    })
    expect(getPaymentFailureReason('canceled')).toMatchObject({
      title: 'Payment was cancelled',
      recoverable: true,
    })
    expect(getPaymentFailureReason('processing')).toMatchObject({
      title: 'Payment is still processing',
      recoverable: false,
    })
    expect(getPaymentFailureReason('raw gateway internals')).toMatchObject({
      title: 'Payment could not be confirmed',
      recoverable: true,
    })
  })

  it('builds success URLs without forcing non-mock orders into mock mode', () => {
    expect(buildPaymentSuccessPath({
      orderNumber: 'OE26070101',
      paymentProvider: 'stripe',
      mock: false,
    })).toBe('/payment/success?order=OE26070101&provider=stripe')

    expect(buildPaymentSuccessPath({
      orderNumber: 'MOCK-123',
      paymentProvider: 'paypal',
      mock: true,
    })).toBe('/payment/success?order=MOCK-123&provider=paypal&mock=true')
  })
})
