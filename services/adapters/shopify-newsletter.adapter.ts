export interface ShopifyNewsletterCustomer {
  id?: string | null
  tags?: string[] | null
  defaultEmailAddress?: { marketingState?: string | null } | null
}

export function mapShopifyNewsletterCustomer(raw?: ShopifyNewsletterCustomer | null) {
  if (!raw?.id) return null
  return {
    id: raw.id,
    tags: raw.tags ?? [],
    subscribed: raw.defaultEmailAddress?.marketingState === 'SUBSCRIBED',
  }
}

