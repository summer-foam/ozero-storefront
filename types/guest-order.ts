import type { ShipmentTracking } from './shipment-tracking'
export interface GuestOrderLookupInput {
  orderNumber: string
  /** Checkout receipt identity; email verification remains mandatory. */
  orderId?: string
  email: string
  captchaToken?: string
}

/** A deliberately read-only projection. Never include contact data or privileged order URLs. */
export interface GuestOrder {
  number: string
  createdAt: string
  cancelledAt: string | null
  paymentStatus: string
  fulfillmentStatus: string
  currency: string
  taxesIncluded: boolean
  totals: { subtotal: string; discount: string; shipping: string; tax: string; total: string }
  items: { id: string; title: string; variant: string; quantity: number; currentQuantity: number; unitPrice: string; image: string }[]
  shipments: {
    id: string
    status: string
    createdAt: string
    estimatedDeliveryAt: string | null
    tracking: ShipmentTracking[]
  }[]
}

export type GuestOrderErrorCode = '' | 'invalid' | 'notFound' | 'rateLimited' | 'verification' | 'unavailable'
