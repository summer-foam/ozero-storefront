import type { CheckoutReceiptResponse } from '~~/types/checkout-kit'

export interface VerifyCheckoutReceiptInput {
  orderId: string
  orderNumber?: string
  email: string
}

export function verifyCheckoutReceipt(input: VerifyCheckoutReceiptInput): Promise<CheckoutReceiptResponse> {
  return $fetch<CheckoutReceiptResponse>('/api/shopify/checkout/receipt', {
    method: 'POST',
    body: {
      orderId: input.orderId,
      orderNumber: input.orderNumber ?? '',
      email: input.email,
    },
    retry: 0,
  })
}

export function fetchSignedCheckoutReceipt(): Promise<CheckoutReceiptResponse> {
  return $fetch<CheckoutReceiptResponse>('/api/shopify/checkout/receipt', {
    method: 'GET',
    retry: 0,
  })
}
