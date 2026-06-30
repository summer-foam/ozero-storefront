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
  items: CartItem[]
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
