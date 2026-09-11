import type { GuestOrder, GuestOrderLookupInput } from '~~/types/guest-order'

export function getGuestOrder(input: GuestOrderLookupInput): Promise<GuestOrder> {
  return $fetch<GuestOrder>('/api/shopify/orders/track', {
    method: 'POST', body: { orderNumber: input.orderNumber, email: input.email, captchaToken: input.captchaToken },
    retry: 0, cache: 'no-store',
  })
}
