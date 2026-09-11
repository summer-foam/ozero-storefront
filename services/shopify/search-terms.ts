import { mapShopifySearchTerms, type ShopifySearchTermsMetafield } from '~~/services/adapters/shopify-search-terms.adapter'
import type { StorefrontGraphqlClient } from './storefront.client'

interface SearchTermsPayload {
  shop: { searchTerms: ShopifySearchTermsMetafield | null }
}

const SEARCH_TERMS_QUERY = `query PopularSearchTerms {
  shop {
    searchTerms: metafield(namespace: "custom", key: "popular_search_terms") { type value }
  }
}`

export async function fetchShopifySearchTerms(client: StorefrontGraphqlClient): Promise<string[]> {
  const payload = await client.query<SearchTermsPayload>(SEARCH_TERMS_QUERY)
  return mapShopifySearchTerms(payload.shop.searchTerms)
}
