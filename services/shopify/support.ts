import type { StorefrontGraphqlClient } from './storefront.client'
import type { ShopifySupportPolicy, SupportMetaobject } from '~~/services/adapters/shopify-support.adapter'
import type { PolicyKey, SupportPageKey } from '~~/types/support'

export const SUPPORT_METAOBJECTS_QUERY = `query SupportMetaobjects($type: String!, $after: String, $language: LanguageCode!) @inContext(language: $language) {
  metaobjects(type: $type, first: 100, after: $after) {
    nodes { handle fields { key value reference { ... on MediaImage { image { url altText } } ... on Metaobject { handle } } } }
    pageInfo { hasNextPage endCursor }
  }
}`
export const SUPPORT_POLICIES_QUERY = `query SupportPolicies($language: LanguageCode!) @inContext(language: $language) {
  shop {
    shipping: shippingPolicy { title body }
    returns: refundPolicy { title body }
    privacy: privacyPolicy { title body }
    terms: termsOfService { title body }
  }
}`

interface SupportRawContent {
  sections?: SupportMetaobject[]
  items?: SupportMetaobject[]
  categories?: SupportMetaobject[]
  questions?: SupportMetaobject[]
  policy?: ShopifySupportPolicy | null
}

async function fetchEntries(client: StorefrontGraphqlClient, type: string, language: string): Promise<SupportMetaobject[]> {
  const entries: SupportMetaobject[] = []
  let after: string | null = null
  const cursors = new Set<string>()
  for (;;) {
    const response: { metaobjects: { nodes: SupportMetaobject[]; pageInfo: { hasNextPage: boolean; endCursor?: string | null } } } = await client.query(SUPPORT_METAOBJECTS_QUERY, { type, after, language })
    entries.push(...response.metaobjects.nodes)
    if (!response.metaobjects.pageInfo.hasNextPage) return entries
    const next = response.metaobjects.pageInfo.endCursor
    if (!next || cursors.has(next)) throw new Error('Invalid Shopify content cursor')
    cursors.add(next)
    after = next
  }
}

export async function fetchShopifySupportContent(client: StorefrontGraphqlClient, page: SupportPageKey, language: string): Promise<SupportRawContent> {
  if (page === 'about') {
    const [sections, items] = await Promise.all([fetchEntries(client, 'about_section', language), fetchEntries(client, 'about_item', language)])
    return { sections, items }
  }
  if (page === 'faq') {
    const [categories, questions] = await Promise.all([fetchEntries(client, 'faq_category', language), fetchEntries(client, 'faq_item', language)])
    return { categories, questions }
  }
  const response = await client.query<{ shop: Record<PolicyKey, ShopifySupportPolicy | null> }>(SUPPORT_POLICIES_QUERY, { language })
  return { policy: response.shop[page] }
}
