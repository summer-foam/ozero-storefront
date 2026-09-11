import type { WishlistChange } from '~~/types/wishlist'

export const WISHLIST_LIMIT = 128
export const GUEST_WISHLIST_KEY = 'ozero_guest_wishlist_v1'
export const isShopifyProductId = (value: unknown): value is string => typeof value === 'string' && /^gid:\/\/shopify\/Product\/[1-9]\d{0,19}$/.test(value)

export class WishlistInputError extends Error {}

export function validateWishlistIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > WISHLIST_LIMIT || !value.every(isShopifyProductId)) {
    throw new WishlistInputError(`A wishlist supports up to ${WISHLIST_LIMIT} Shopify products.`)
  }
  return [...new Set(value)]
}

export function parseWishlistChange(input: unknown): WishlistChange {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new WishlistInputError('Invalid wishlist change.')
  const value = input as Record<string, unknown>
  if (Object.keys(value).some(key => !['action', 'productIds'].includes(key)) || !['add', 'remove', 'merge'].includes(String(value.action))) {
    throw new WishlistInputError('Invalid wishlist change.')
  }
  const productIds = validateWishlistIds(value.productIds)
  if (value.action !== 'merge' && productIds.length !== 1) throw new WishlistInputError('Choose one product.')
  return { action: value.action as WishlistChange['action'], productIds }
}

export function applyWishlistChange(existing: string[], change: WishlistChange): string[] {
  const current = validateWishlistIds(existing)
  const incoming = validateWishlistIds(change.productIds)
  const next = change.action === 'remove'
    ? current.filter(id => !incoming.includes(id))
    : [...new Set([...current, ...incoming])]
  return validateWishlistIds(next)
}

export function readGuestWishlist(storage: Pick<Storage, 'getItem'>): string[] {
  const raw = storage.getItem(GUEST_WISHLIST_KEY)
  return raw ? validateWishlistIds(JSON.parse(raw)) : []
}
