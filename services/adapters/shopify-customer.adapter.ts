import type { AuthUser } from '~~/types/auth'

export interface ShopifyCustomerIdentity {
  id?: string | null
  emailAddress?: { emailAddress?: string | null } | null
}

export function mapShopifyCustomerIdentity(raw?: ShopifyCustomerIdentity | null): AuthUser {
  if (!raw?.id || !/^gid:\/\/shopify\/Customer\/[1-9]\d*$/.test(raw.id)) throw new Error('Invalid customer identity')
  return { id: raw.id, email: raw.emailAddress?.emailAddress ?? '' }
}
