import { createError } from 'h3'
import { parseShopifyContentContext } from './content-context'
import { localizeShopifyContentLinks } from '~~/services/adapters/shopify-menu.adapter'
import { mapShopifyAbout, mapShopifyFAQ, mapShopifyPolicy } from '~~/services/adapters/shopify-support.adapter'
import { fetchShopifySupportContent } from '~~/services/shopify/support'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { SupportContentResponse, SupportPageKey } from '~~/types/support'

export async function loadShopifySupportContent(client: StorefrontGraphqlClient, query: Record<string, unknown>, internalHosts: string[] = []): Promise<SupportContentResponse> {
  if (typeof query.page !== 'string' || !['about', 'faq', 'shipping', 'returns', 'privacy', 'terms'].includes(query.page)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid content page' })
  }
  const context = parseShopifyContentContext(query)
  const page = query.page as SupportPageKey
  const raw = await fetchShopifySupportContent(client, page, context)
  if (page === 'about') return localizeShopifyContentLinks({ about: mapShopifyAbout(raw.sections ?? [], raw.items ?? []) }, internalHosts, context.locale)
  if (page === 'faq') return { categories: mapShopifyFAQ(raw.categories ?? [], raw.questions ?? []) }
  return localizeShopifyContentLinks({ policy: mapShopifyPolicy(raw.policy, page) }, internalHosts, context.locale)
}
