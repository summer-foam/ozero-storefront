import { validateWishlistIds } from '~~/utils/wishlist'

export interface ShopifyWishlistMetafield { jsonValue: unknown; compareDigest: string; type: string }

export function mapShopifyWishlist(raw: ShopifyWishlistMetafield | null): { productIds: string[]; digest: string | null } {
  if (raw === null) return { productIds: [], digest: null }
  if (!raw || raw.type !== 'list.product_reference' || typeof raw.compareDigest !== 'string' || !raw.compareDigest) {
    throw new Error('Invalid wishlist data')
  }
  return { productIds: validateWishlistIds(raw.jsonValue), digest: raw.compareDigest }
}
