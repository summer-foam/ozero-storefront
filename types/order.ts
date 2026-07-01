export interface Order {
  orderNumber: string
  status: string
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

export interface OrderDetail {
  orderNumber: string
  email: string
  status: string
  statusCode: number
  paymentType: string
  shippingMethod: string
  currency: string
  currencySign: string
  totals: OrderTotals
  shippingAddress: OrderAddress
  items: OrderLineItem[]
}
