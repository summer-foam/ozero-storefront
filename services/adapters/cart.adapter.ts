import type { Cart, CartItem } from '~~/types/cart'

export function mapCartItem(raw: any): CartItem {
  return {
    id: String(raw?.id ?? raw?.skuId ?? ''),
    productId: String(raw?.productId ?? ''),
    skuId: String(raw?.skuId ?? ''),
    title: String(raw?.productName ?? raw?.title ?? ''),
    quantity: Number(raw?.quantity ?? 0),
    price: Number(raw?.price ?? raw?.sellingPrice ?? 0)
  }
}

export function mapCart(raw: any): Cart {
  const items = Array.isArray(raw?.items) ? raw.items.map(mapCartItem) : []

  return {
    items
  }
}
