import type { SupportContentResponse, SupportPageKey } from '~~/types/support'

export function getShopifySupportContent(page: SupportPageKey, locale: string): Promise<SupportContentResponse> {
  return $fetch<SupportContentResponse>('/api/shopify/support', { query: { page, locale } })
}
