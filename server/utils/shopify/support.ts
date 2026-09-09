import { createError } from 'h3'
import { STOREFRONT_MARKETS } from '~~/config/storefront-markets'
import { mapShopifyAbout, mapShopifyFAQ, mapShopifyPolicy } from '~~/services/adapters/shopify-support.adapter'
import { fetchShopifySupportContent } from '~~/services/shopify/support'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { SupportContentResponse, SupportPageKey } from '~~/types/support'

export async function loadShopifySupportContent(client: StorefrontGraphqlClient, query: Record<string, unknown>): Promise<SupportContentResponse> {
  if (typeof query.page !== 'string' || !['about', 'faq', 'shipping', 'returns', 'privacy', 'terms'].includes(query.page)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid content page' })
  }
  const market = STOREFRONT_MARKETS.find(item => item.enabled && item.locale === (query.locale ?? 'en'))
  if (!market) throw createError({ statusCode: 400, statusMessage: 'Invalid content locale' })
  const page = query.page as SupportPageKey
  const language = market.language.split('-')[0]!.toUpperCase()
  const raw = await fetchShopifySupportContent(client, page, language)
  if (page === 'about') return { about: mapShopifyAbout(raw.sections ?? [], raw.items ?? []) }
  if (page === 'faq') return { categories: mapShopifyFAQ(raw.categories ?? [], raw.questions ?? []) }
  return { policy: mapShopifyPolicy(raw.policy, page) }
}
