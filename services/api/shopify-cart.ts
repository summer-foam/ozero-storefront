import type { Cart } from '~~/types/cart'
import { readShopifyAttributionHeaders } from '~~/services/analytics/shopify-cookies.client'

export interface ShopifyCartContext {
  country: string
  language: string
  expectedBuyerCountryCode?: string
}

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
  const attributionHeaders = readShopifyAttributionHeaders()
  return $fetch<ShopifyCartResponse>('/api/shopify/cart', {
    method: 'POST',
    body,
    ...(Object.keys(attributionHeaders).length ? { headers: attributionHeaders } : {}),
  })
}

export function getShopifyCart(cartId: string, context?: ShopifyCartContext) {
  return request({ operation: 'get', cartId, ...context })
}

export async function getShopifyCheckout(cartId: string, context?: ShopifyCartContext): Promise<{ cart: Cart; checkoutUrl: string }> {
  const session = await $fetch<{ sessionKey: string | null }>('/api/shopify/auth/session', { retry: 0 })
  const attributionHeaders = readShopifyAttributionHeaders()
  const result = await $fetch<{ cart: Cart; checkoutUrl: string }>('/api/shopify/checkout', {
    method: 'POST',
    body: { cartId, ...context },
    retry: 0,
    headers: {
      'X-Ozero-Session': session.sessionKey ?? 'guest',
      ...attributionHeaders,
    },
  })
  // A different tab can log in/out while Shopify prepares the checkout.
  const current = await $fetch<{ sessionKey: string | null }>('/api/shopify/auth/session', { retry: 0 })
  if (current.sessionKey !== session.sessionKey) throw new Error('Your account changed. Please retry checkout.')
  return result
}

export function createShopifyCart(line: ShopifyCartLineInput, country?: string, context?: ShopifyCartContext) {
  return request({
    operation: 'create',
    variantId: line.variantId,
    quantity: line.quantity,
    ...(country ? { country } : {}),
    ...context,
  })
}

export function addShopifyCartLine(cartId: string, line: ShopifyCartLineInput, context?: ShopifyCartContext) {
  return request({ operation: 'add', cartId, variantId: line.variantId, quantity: line.quantity, ...context })
}

export function updateShopifyCartLine(cartId: string, lineId: string, quantity: number, variantId?: string, context?: ShopifyCartContext) {
  return request({ operation: 'update', cartId, lineId, quantity, ...(variantId ? { variantId } : {}), ...context })
}

export function removeShopifyCartLine(cartId: string, lineId: string, context?: ShopifyCartContext) {
  return request({ operation: 'remove', cartId, lineId, ...context })
}

export function updateShopifyCartDiscounts(cartId: string, discountCodes: string[], context?: ShopifyCartContext) {
  return request({ operation: 'discount', cartId, discountCodes, ...context })
}

export function updateShopifyCartBuyerIdentity(
  cartId: string,
  buyerIdentity: ShopifyCartBuyerIdentityInput,
  context?: ShopifyCartContext,
) {
  return request({ operation: 'buyerIdentity', cartId, buyerIdentity, ...context })
}

export function addShopifyCartDeliveryAddress(
  cartId: string,
  address: ShopifyCartDeliveryAddressInput,
  context?: ShopifyCartContext,
) {
  return request({ operation: 'deliveryAddress', cartId, address, ...context })
}
