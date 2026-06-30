interface PaymentSdkPublicConfig {
  stripePublishableKey?: unknown
  paypalClientId?: unknown
}

export interface PaymentSdkConfig {
  stripePublishableKey: string
  paypalClientId: string
  stripeReady: boolean
  paypalReady: boolean
}

export function getPaymentSdkConfig(config: PaymentSdkPublicConfig): PaymentSdkConfig {
  const stripePublishableKey = String(config.stripePublishableKey ?? '').trim()
  const paypalClientId = String(config.paypalClientId ?? '').trim()
  return {
    stripePublishableKey,
    paypalClientId,
    stripeReady: Boolean(stripePublishableKey),
    paypalReady: Boolean(paypalClientId),
  }
}

export async function loadStripeSdk(publishableKey: string) {
  if (!publishableKey) return null
  const { loadStripe } = await import('@stripe/stripe-js')
  return loadStripe(publishableKey)
}

export async function loadPayPalSdk(clientId: string) {
  if (!clientId) return null
  const { loadScript } = await import('@paypal/paypal-js')
  return loadScript({ clientId })
}
