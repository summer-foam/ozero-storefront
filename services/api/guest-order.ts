import type { GuestOrder, GuestOrderLookupInput } from '~~/types/guest-order'

export function getGuestOrder(input: GuestOrderLookupInput): Promise<GuestOrder> {
  return $fetch<GuestOrder>('/api/shopify/orders/track', {
    method: 'POST',
    body: {
      orderNumber: input.orderNumber,
      email: input.email,
      ...(input.orderId ? { orderId: input.orderId } : {}),
      ...(input.captchaToken ? { captchaToken: input.captchaToken } : {}),
    },
    retry: 0, cache: 'no-store',
  })
}
