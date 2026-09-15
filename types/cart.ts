export interface CartItem {
  id: string
  productId: string
  skuId: string
  title: string
  quantity: number
  price: number
  image: string
  variant: string
  color?: string
  size?: string
  currency: string
  originalPrice?: number
  maxQuantity?: number
  lineSubtotal?: number
  lineTotal?: number
}

export interface CartDiscountCode {
  code: string
  applicable: boolean
}

export interface CartDiscount {
  source: 'code' | 'automatic' | 'custom'
  target: 'items' | 'shipping'
  code?: string
  title?: string
  amount: number
}

export interface CartWarning {
  code: string
  message: string
  target?: string
}

export interface CartUserError {
  code?: string
  message: string
  field?: string[]
}

export interface Cart {
  id?: string
  checkoutUrl?: string
  buyerCountryCode?: string
  warnings?: CartWarning[]
  /** Currency evidence for every returned cart, line and discount cost. */
  costCurrencyCodes?: string[]
  items: CartItem[]
  currency?: string
  subtotal?: number
  /** Merchandise subtotal before line/cart discounts; excludes compare-at savings. */
  itemsSubtotal?: number
  total?: number
  discountTotal?: number
  shippingDiscountTotal?: number
  discountCodes?: CartDiscountCode[]
  discounts?: CartDiscount[]
  taxTotal?: number
}

export interface CartReconChange {
  skuId: string
  type: 'price' | 'stock' | 'removed'
  message: string
  newPrice?: number
  newStock?: number
}

export interface CartReconResult {
  changes: CartReconChange[]
  ok: boolean
}
