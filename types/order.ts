export type OrderStatusKind =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'unknown'

export interface OrderActionAvailability {
  canContinuePayment: boolean
  canConfirmReceipt: boolean
  canRequestAfterSales: boolean
}

export interface Order {
  orderNumber: string
  status: string
}

export interface OrderListResult {
  orders: OrderSummary[]
  pageCount: number
  totalCount: number
}

export interface OrderAddress {
  country: string
  firstName: string
  lastName: string
  address1: string
  address2: string
  city: string
  state: string
  zipCode: string
  phone: string
}

export interface OrderTotals {
  subtotal: number
  discount: number
  shipping: number
  paymentFee: number
  total: number
}

export interface OrderLineItem {
  id: string
  productId: string
  skuId: string
  title: string
  variant: string
  image: string
  quantity: number
  price: number
  lineTotal: number
  currency: string
}

export interface OrderSummary {
  id: string
  orderNumber: string
  status: string
  statusCode: number
  statusKind: OrderStatusKind
  actions: OrderActionAvailability
  createdAt: string
  totalQuantity: number
  total: number
  currency: string
  currencySign: string
  items: OrderLineItem[]
}

export interface OrderDetail {
  orderNumber: string
  email: string
  status: string
  statusCode: number
  statusKind: OrderStatusKind
  actions: OrderActionAvailability
  paymentType: string
  shippingMethod: string
  currency: string
  currencySign: string
  totals: OrderTotals
  shippingAddress: OrderAddress
  items: OrderLineItem[]
}
