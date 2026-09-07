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
}

export interface Cart {
  id?: string
  checkoutUrl?: string
  items: CartItem[]
  currency?: string
  subtotal?: number
  total?: number
  discountTotal?: number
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
