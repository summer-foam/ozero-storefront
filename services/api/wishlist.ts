import type { CustomerSessionView, WishlistView, WishlistChange, WishlistProducts } from '~~/types/wishlist'
import { toShopifyLanguageCode } from './shopify'

export const getShopifyCustomerSession = () => $fetch<CustomerSessionView>('/api/shopify/auth/session', { retry: 0 })
export const getShopifyWishlist = (sessionKey: string) => $fetch<WishlistView>('/api/shopify/wishlist', { headers: { 'X-Ozero-Session': sessionKey }, retry: 0 })
export const changeShopifyWishlist = (body: WishlistChange, sessionKey: string) => $fetch<WishlistView>('/api/shopify/wishlist', { method: 'POST', headers: { 'X-Ozero-Session': sessionKey }, body, retry: 0 })
export const getShopifyWishlistProducts = (productIds: string[], context: { country: string; language: string }) =>
  $fetch<WishlistProducts>('/api/shopify/wishlist/products', { method: 'POST', body: { productIds, country: context.country, language: toShopifyLanguageCode(context.language) }, retry: 0 })
