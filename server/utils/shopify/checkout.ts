import { fetchShopifyCart } from '~~/services/shopify/cart'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import { getCheckoutRedirect, ShopifyCheckoutError } from '~~/services/shopify/checkout'

export async function prepareHostedCheckout(cartId: string, config: { storeDomain: string; checkoutAllowedHosts?: string }, client: StorefrontGraphqlClient) {
  const { cart } = await fetchShopifyCart({ operation: 'get', cartId }, client)
  if (!cart || cart.id !== cartId || !cart.items.length) {
    throw new ShopifyCheckoutError('Your Shopify cart is empty or has expired.')
  }
  return { cart, checkoutUrl: getCheckoutRedirect(cart, config.storeDomain, config.checkoutAllowedHosts) }
}
