export async function createStripePaymentIntent(body: Record<string, unknown>) {
  return createApiClient()('/StripePay/CreatePaymentIntent', {
    method: 'POST',
    body
  })
}

export async function createPayPalCheckout(body: Record<string, unknown>) {
  return createApiClient()('/PayPal/CreatePayPalCheckout', {
    method: 'POST',
    body
  })
}
