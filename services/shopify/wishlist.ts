import type { ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { mapShopifyWishlist, type ShopifyWishlistMetafield } from '~~/services/adapters/shopify-wishlist.adapter'
import { applyWishlistChange } from '~~/utils/wishlist'
import type { WishlistChange } from '~~/types/wishlist'

export const WISHLIST_QUERY = `query CustomerWishlist($id: ID!) {
  customer(id: $id) { saved: metafield(namespace: "custom", key: "ozero_wishlist") { jsonValue compareDigest type } }
}`
export const WISHLIST_MUTATION = `mutation UpdateCustomerWishlist($metafields: [MetafieldsSetInput!]!) {
  metafieldsSet(metafields: $metafields) {
    metafields { jsonValue compareDigest type }
    userErrors { code }
  }
}`

export async function readCustomerWishlist(customerId: string, client: ShopifyAdminClient) {
  if (!/^gid:\/\/shopify\/Customer\/[1-9]\d*$/.test(customerId)) throw new Error('Invalid customer identity')
  const response = await client.request<{ customer: { saved: ShopifyWishlistMetafield | null } | null }>(WISHLIST_QUERY, { id: customerId })
  if (!response.customer) throw new Error('Customer unavailable')
  return mapShopifyWishlist(response.customer.saved)
}

export async function updateCustomerWishlist(customerId: string, change: WishlistChange, client: ShopifyAdminClient): Promise<string[]> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await readCustomerWishlist(customerId, client)
    const next = applyWishlistChange(current.productIds, change)
    if (JSON.stringify(next) === JSON.stringify(current.productIds)) return next
    const response = await client.request<{
      metafieldsSet: { metafields: ShopifyWishlistMetafield[] | null; userErrors: Array<{ code: string }> }
    }>(WISHLIST_MUTATION, { metafields: [{
      ownerId: customerId, namespace: 'custom', key: 'ozero_wishlist', type: 'list.product_reference',
      value: JSON.stringify(next), compareDigest: current.digest,
    }] })
    const result = response.metafieldsSet
    if (result?.userErrors?.length && result.userErrors.every(error => error.code === 'INVALID_COMPARE_DIGEST' || error.code === 'STALE_OBJECT')) continue
    if (!result || !Array.isArray(result.userErrors) || result.userErrors.length || !result.metafields?.[0]) throw new Error('Wishlist update failed')
    return mapShopifyWishlist(result.metafields[0]).productIds
  }
  throw new Error('Wishlist changed on another device. Please retry.')
}
