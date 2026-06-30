import type { CheckoutShippingMethod } from '~~/types/checkout'

export const MOCK_CHECKOUT_SHIPPING_METHODS: readonly CheckoutShippingMethod[] = [
  {
    id: 'standard',
    label: 'Standard Shipping',
    description: '2-7 business days',
    price: 0,
    minDays: 2,
    maxDays: 7,
    shippingType: 0,
  },
  {
    id: 'express',
    label: 'Express Shipping',
    description: '2-5 business days',
    price: 20,
    minDays: 2,
    maxDays: 5,
    shippingType: 1,
  },
  {
    id: 'priority',
    label: 'Priority Shipping',
    description: '2-4 business days',
    price: 30,
    minDays: 2,
    maxDays: 4,
    shippingType: 2,
  },
]

export async function checkoutCart(body: Record<string, unknown>) {
  return createApiClient()('/ShoppingCart/CheckOutCart', {
    method: 'POST',
    body
  })
}

export async function getCheckoutShippingMethods(): Promise<CheckoutShippingMethod[]> {
  // TODO(backend): call POST /api/Logistics/GetShippingMethodList once auth and
  // real address IDs are available. Phase 1 keeps a stable US-first mock set.
  return [...MOCK_CHECKOUT_SHIPPING_METHODS]
}

export async function createCheckoutOrder(body: Record<string, unknown>) {
  return $fetch('/api/checkout/create', {
    method: 'POST',
    body,
  })
}
