import { createError } from 'h3'
import type { StorefrontContextOptions } from '~~/config/storefront-markets'
import { parseShopifyContentContext } from './content-context'
import { localizeShopifyContentLinks } from '~~/services/adapters/shopify-menu.adapter'
import { mapShopifyAbout, mapShopifyFAQ, mapShopifyPolicy } from '~~/services/adapters/shopify-support.adapter'
import { fetchShopifySupportContent } from '~~/services/shopify/support'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { SupportContentResponse, SupportPageKey } from '~~/types/support'

export function parseShopifySupportQuery(
  query: Record<string, unknown>,
  options: StorefrontContextOptions = {},
) {
  if (typeof query.page !== 'string' || !['about', 'faq', 'shipping', 'returns', 'privacy', 'terms'].includes(query.page)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid content page' })
  }
  const context = parseShopifyContentContext(query, options)
  return { page: query.page as SupportPageKey, context }
}

export async function loadShopifySupportContent(
  client: StorefrontGraphqlClient,
  query: Record<string, unknown>,
  internalHosts: string[] = [],
  options: StorefrontContextOptions = {},
): Promise<SupportContentResponse> {
  const { page, context } = parseShopifySupportQuery(query, options)
  const raw = await fetchShopifySupportContent(client, page, context)
  if (page === 'about') return localizeShopifyContentLinks({ about: mapShopifyAbout(raw.sections ?? [], raw.items ?? []) }, internalHosts, context.locale)
  if (page === 'faq') return { categories: mapShopifyFAQ(raw.categories ?? [], raw.questions ?? []) }
  return localizeShopifyContentLinks({ policy: mapShopifyPolicy(raw.policy, page) }, internalHosts, context.locale)
}
