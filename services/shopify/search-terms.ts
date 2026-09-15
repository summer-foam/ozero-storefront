import { contentContext } from './content'
import type { ShopifyCatalogContext } from '~~/services/api/shopify'
import { mapShopifySearchTerms, type ShopifySearchTermsMetafield } from '~~/services/adapters/shopify-search-terms.adapter'
import type { StorefrontGraphqlClient } from './storefront.client'

interface SearchTermsPayload {
  shop: { searchTerms: ShopifySearchTermsMetafield | null }
}

const SEARCH_TERMS_QUERY = `query PopularSearchTerms($country: CountryCode!, $language: LanguageCode!) @inContext(country: $country, language: $language) {
  shop {
    searchTerms: metafield(namespace: "custom", key: "popular_search_terms") { type value }
  }
}`

export async function fetchShopifySearchTerms(client: StorefrontGraphqlClient, context: ShopifyCatalogContext = {}): Promise<string[]> {
  const payload = await client.query<SearchTermsPayload>(SEARCH_TERMS_QUERY, contentContext(context))
  return mapShopifySearchTerms(payload.shop.searchTerms)
}
