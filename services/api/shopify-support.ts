import { contextQuery, type ShopifyCatalogContext } from './shopify'
import type { SupportContentResponse, SupportPageKey } from '~~/types/support'

export function getShopifySupportContent(page: SupportPageKey, context: ShopifyCatalogContext | string): Promise<SupportContentResponse> {
  return $fetch<SupportContentResponse>('/api/shopify/support', { query: { page, ...contextQuery(typeof context === 'string' ? { language: context } : context) } })
}
