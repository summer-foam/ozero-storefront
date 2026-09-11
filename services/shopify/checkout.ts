import type { Cart } from '~~/types/cart'
import { trustedShopifyUrl } from '~~/config/shopify-urls'

export class ShopifyCheckoutError extends Error {
  constructor(message: string) { super(message); this.name = 'ShopifyCheckoutError' }
}

/** Server boundary validation using deployment-owned hosts. */
export function getCheckoutRedirect(cart: Cart, storeDomain: string, additionalHosts = ''): string {
  const url = trustedShopifyUrl(cart.checkoutUrl, storeDomain, additionalHosts)
  if (!url) throw new ShopifyCheckoutError('Shopify checkout URL is unavailable or invalid.')
  return url
}
