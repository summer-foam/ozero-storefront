import { resolveStorefrontContext, type StorefrontContextOptions } from '~~/config/storefront-markets'
import { fetchShopifyCart, ShopifyCartMutationError } from '~~/services/shopify/cart'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { Cart } from '~~/types/cart'
import type { ShopifyCartRequest } from './cart'
import { withShopifyCartLock } from './cart-lock'

export class ShopifyCartContextError extends Error {
  constructor(message = 'Your cart market changed. Please refresh your cart.') {
    super(message)
    this.name = 'ShopifyCartContextError'
  }
}

export function assertShopifyCartCountry(cart: Cart | null, country: string, cartId?: string): asserts cart is Cart {
  if (!cart || (cartId && cart.id !== cartId)) throw new ShopifyCartMutationError('Your Shopify cart has expired. Please refresh your cart.')
  if (cart.buyerCountryCode !== country) throw new ShopifyCartContextError()
}

/** Synchronization and the requested operation share the checkout lock. */
export async function runShopifyCartRequest(
  request: ShopifyCartRequest,
  client: StorefrontGraphqlClient,
  options: StorefrontContextOptions = {},
) {
  const market = resolveStorefrontContext({ country: request.country ?? request.buyerIdentity?.countryCode, language: request.language }, options)
  const context = { country: market.countryCode, language: market.shopifyLanguage }
  const operation = { ...request, ...context }
  if (operation.operation === 'create') {
    const result = await fetchShopifyCart(operation, client, options)
    assertShopifyCartCountry(result.cart, context.country)
    return result
  }
  return withShopifyCartLock(operation.cartId!, async () => {
    const observed = await fetchShopifyCart({ operation: 'get', cartId: operation.cartId, ...context }, client, options)
    if (!observed.cart) {
      if (operation.operation === 'get') return observed
      throw new ShopifyCartMutationError('Your Shopify cart has expired. Please refresh your cart.')
    }
    if (observed.cart.id !== operation.cartId) throw new ShopifyCartContextError()
    if (operation.expectedBuyerCountryCode && observed.cart.buyerCountryCode !== operation.expectedBuyerCountryCode) {
      throw new ShopifyCartContextError()
    }
    // Reading a localized cart never changes its buyer market. The frontend
    // explicitly requests buyerIdentity when it intends to switch markets.
    if (operation.operation === 'get') return observed
    let synchronized = observed
    if (operation.operation !== 'buyerIdentity' && observed.cart.buyerCountryCode !== context.country) {
      synchronized = await fetchShopifyCart({
        operation: 'buyerIdentity', cartId: operation.cartId, ...context,
        buyerIdentity: { countryCode: context.country },
      }, client, options)
      assertShopifyCartCountry(synchronized.cart, context.country, operation.cartId)
    }
    const result = await fetchShopifyCart(operation, client, options).catch((error: unknown) => {
      if (error instanceof ShopifyCartMutationError && synchronized.cart?.warnings?.length) {
        // The country update already changed Shopify, even when this write fails.
        throw new ShopifyCartMutationError(error.message, error.userErrors, [
          ...synchronized.cart.warnings, ...error.warnings,
        ])
      }
      throw error
    })
    assertShopifyCartCountry(result.cart, context.country, operation.cartId)
    if (synchronized.cart?.warnings?.length) {
      result.cart.warnings = [...synchronized.cart.warnings, ...(result.cart.warnings ?? [])]
    }
    return result
  })
}
