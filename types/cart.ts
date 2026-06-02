export interface CartItem {
  id: string
  productId: string
  skuId: string
  title: string
  quantity: number
  price: number
}

export interface Cart {
  items: CartItem[]
}
