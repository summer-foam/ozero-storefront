import { describe, expect, it } from 'vitest'
import { getPaymentSdkConfig } from '../../../utils/payment-sdk'

describe('payment SDK config', () => {
  it('reports missing public keys without blocking mock checkout', () => {
    expect(getPaymentSdkConfig({})).toEqual({
      stripePublishableKey: '',
      paypalClientId: '',
      stripeReady: false,
      paypalReady: false,
    })
  })

  it('reports configured public keys', () => {
    expect(getPaymentSdkConfig({
      stripePublishableKey: 'pk_test_123',
      paypalClientId: 'paypal-client',
    })).toMatchObject({
      stripeReady: true,
      paypalReady: true,
    })
  })
})
