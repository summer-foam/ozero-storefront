import { fetchShopifyCart } from '~~/services/shopify/cart'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import { getCheckoutRedirect, ShopifyCheckoutError } from '~~/services/shopify/checkout'
import { resolveStorefrontContext, type StorefrontContextOptions } from '~~/config/storefront-markets'
import type { ShopifyCartContext } from './cart'
import type { Cart } from '~~/types/cart'

function assertCheckoutCart(cart: Cart | null, cartId: string, country: string): asserts cart is Cart {
  if (!cart || cart.id !== cartId || !cart.items.length) throw new ShopifyCheckoutError('Your Shopify cart is empty or has expired.')
  if (cart.buyerCountryCode !== country) throw new ShopifyCheckoutError('Your cart country is not synchronized.')
  if (cart.currency !== 'USD' || !cart.costCurrencyCodes?.length || cart.costCurrencyCodes.some(code => code !== 'USD')
    || cart.items.some(item => item.currency !== 'USD')) {
    throw new ShopifyCheckoutError('Your cart currency is not supported.')
  }
}

/** Caller holds withShopifyCartLock across this work and session verification. */
export async function prepareHostedCheckout(
  cartId: string,
  config: { storeDomain: string; checkoutAllowedHosts?: string },
  client: StorefrontGraphqlClient,
  customerAccessToken: string | null = null,
  context?: ShopifyCartContext,
  options: StorefrontContextOptions = {},
) {
  const market = resolveStorefrontContext(context ?? {}, options)
  if (!market.checkoutEnabled) throw new ShopifyCheckoutError('Checkout is not yet available for this market.')
  const requestContext = { country: market.countryCode, language: market.shopifyLanguage }
  // Always replace identity, including after logout, and explicitly synchronize
  // the selected country. Never rely on @inContext(country) for a cart.
  const bound = await fetchShopifyCart({
    operation: 'buyerIdentity', cartId, ...requestContext,
    buyerIdentity: { customerAccessToken, email: null, phone: null, countryCode: market.countryCode },
  }, client, options)
  assertCheckoutCart(bound.cart, cartId, market.countryCode)
  const { cart } = await fetchShopifyCart({ operation: 'get', cartId, ...requestContext }, client, options)
  assertCheckoutCart(cart, cartId, market.countryCode)
  cart.warnings = [...(bound.cart.warnings ?? []), ...(cart.warnings ?? [])]
  return { cart, checkoutUrl: getCheckoutRedirect(cart, config.storeDomain, config.checkoutAllowedHosts) }
}
