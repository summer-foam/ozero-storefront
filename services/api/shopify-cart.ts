import type { Cart } from '~~/types/cart'

export type ShopifyCartLineInput = {
  variantId: string
  quantity: number
}

export interface ShopifyCartResponse {
  cart: Cart | null
}

export interface ShopifyCartBuyerIdentityInput {
  email?: string
  countryCode?: string
  phone?: string
}

export interface ShopifyCartDeliveryAddressInput {
  firstName?: string
  lastName?: string
  address1: string
  address2?: string
  city: string
  provinceCode?: string
  zip: string
  countryCode: string
  phone?: string
}

async function request(body: Record<string, unknown>): Promise<ShopifyCartResponse> {
  return $fetch<ShopifyCartResponse>('/api/shopify/cart', { method: 'POST', body })
}

export function getShopifyCart(cartId: string) {
  return request({ operation: 'get', cartId })
}

export function getShopifyCheckout(cartId: string): Promise<{ cart: Cart; checkoutUrl: string }> {
  return $fetch<{ cart: Cart; checkoutUrl: string }>('/api/shopify/checkout', { method: 'POST', body: { cartId }, retry: 0 })
}

export function createShopifyCart(line: ShopifyCartLineInput, country?: string) {
  return request({
    operation: 'create',
    variantId: line.variantId,
    quantity: line.quantity,
    ...(country ? { country } : {}),
  })
}

export function addShopifyCartLine(cartId: string, line: ShopifyCartLineInput) {
  return request({ operation: 'add', cartId, variantId: line.variantId, quantity: line.quantity })
}

export function updateShopifyCartLine(cartId: string, lineId: string, quantity: number, variantId?: string) {
  return request({ operation: 'update', cartId, lineId, quantity, ...(variantId ? { variantId } : {}) })
}

export function removeShopifyCartLine(cartId: string, lineId: string) {
  return request({ operation: 'remove', cartId, lineId })
}

export function updateShopifyCartDiscounts(cartId: string, discountCodes: string[]) {
  return request({ operation: 'discount', cartId, discountCodes })
}

export function updateShopifyCartBuyerIdentity(
  cartId: string,
  buyerIdentity: ShopifyCartBuyerIdentityInput,
) {
  return request({ operation: 'buyerIdentity', cartId, buyerIdentity })
}

export function addShopifyCartDeliveryAddress(
  cartId: string,
  address: ShopifyCartDeliveryAddressInput,
) {
  return request({ operation: 'deliveryAddress', cartId, address })
}
