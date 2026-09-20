import type { ShipmentTracking } from './shipment-tracking'
import type { CustomerAddressInput } from './customer-profile'

export type OrderAction = 'cancel' | 'change_address' | 'return' | 'refund' | 'exchange' | 'confirm_receipt'
export type CustomerOrderFinancialStatus = 'PAID' | 'AUTHORIZED' | 'PENDING' | 'PARTIALLY_PAID' | 'PARTIALLY_REFUNDED' | 'REFUNDED' | 'VOIDED' | 'EXPIRED' | 'UNKNOWN'
export type OrderRequestStatus = 'pending' | 'approved' | 'executing' | 'uncertain' | 'completed' | 'rejected'
export interface OrderActionInput {
  action: OrderAction
  requestId: string
  reason?: string
  lines?: { lineItemId: string; quantity: number; exchangeVariantId?: string }[]
  shippingAddress?: CustomerAddressInput
  fulfillmentId?: string
}
export interface OrderRequest {
  id: string
  orderId: string
  action: OrderAction
  status: OrderRequestStatus
  payload: OrderActionInput
  createdAt: string
  updatedAt: string
  message?: string
  nativeReturnId?: string
  adminUrl?: string
  merchantContext?: { customerId: string; orderNumber: string; paymentStatus: string; fulfillmentStatus: string; total: number; currency: string }
}
export interface CustomerOrderLine {
  id: string; title: string; variantTitle: string; quantity: number; refundableQuantity: number
  price: number; image: string; productId: string | null; variantId: string | null
}
export interface CustomerOrderFulfillment {
  id: string; status: string; createdAt: string; estimatedDeliveryAt: string | null
  tracking: ShipmentTracking[]
  lines: { lineItemId: string; quantity: number }[]
  receivedAt: string | null
}
export interface CustomerOrder {
  id: string; number: string; createdAt: string; currency: string; paymentStatus: CustomerOrderFinancialStatus
  fulfillmentStatus: string; total: number; cancelledAt: string | null
  lines: CustomerOrderLine[]
  shippingAddress: CustomerAddressInput | null
  fulfillments: CustomerOrderFulfillment[]
  paymentUrl: string | null
  statusPageUrl: string | null
  returns: { id: string; status: string }[]
  refunds: { id: string; amount: number; currency: string; createdAt: string }[]
  actions: Record<OrderAction, { eligible: boolean; mode: 'automatic' | 'review' | 'declaration'; reason: string }>
  requests: OrderRequest[]
}
export interface CustomerOrderPage {
  orders: CustomerOrder[]
  pageInfo: { hasNextPage: boolean; endCursor: string | null }
}
export interface MerchantOrderDecision { decision: 'approve' | 'reject' | 'reconcile'; reason?: string }
