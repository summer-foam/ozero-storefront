import type { CartItem } from '~~/types/cart'

export interface ShippingInput {
  threshold: number
  fee: number
}

export interface GrandTotalInput {
  subtotal: number
  discount: number
  shipping: number
}

export function calculateLineOriginalDiscount(item: CartItem): number {
  if (item.originalPrice == null || item.originalPrice <= item.price) return 0
  return (item.originalPrice - item.price) * item.quantity
}

export function calculateCartDiscountTotal(_items: CartItem[], couponDiscount = 0): number {
  // Prices already include compare-at markdowns. Only an additional coupon
  // reduces the sale-price subtotal. Shopify totals are returned by the server.
  return Math.max(0, couponDiscount)
}

export function calculateAmountToFreeShip(subtotal: number, threshold: number): number {
  if (threshold <= 0) return 0
  return Math.max(0, threshold - subtotal)
}

export function calculateFreeShipProgress(subtotal: number, threshold: number): number {
  if (threshold <= 0) return 1
  return Math.min(1, Math.max(0, subtotal / threshold))
}

export function calculateShippingFee(subtotal: number, shipping: ShippingInput | null | undefined): number {
  if (!shipping) return 0
  return calculateAmountToFreeShip(subtotal, shipping.threshold) <= 0 ? 0 : Math.max(0, shipping.fee)
}

export function calculateGrandTotal({ subtotal, discount, shipping }: GrandTotalInput): number {
  return Math.max(0, subtotal - discount + shipping)
}

export function clampCartQuantity(quantity: number, maxQuantity?: number): number {
  if (quantity <= 0) return 0
  const max = maxQuantity ?? 10
  return Math.min(Math.max(1, quantity), max)
}
