import { resolveStorefrontContext, type StorefrontContextOptions } from '~~/config/storefront-markets'
import {
  mapShopifyPredictiveSearch,
  type ShopifyPredictiveSearchPayload,
} from '~~/services/adapters/shopify-predictive-search.adapter'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { PredictiveSearchResult } from '~~/types/search'

export interface ShopifyPredictiveSearchRequest {
  query: string
  limit: number
  country: string
  language: string
}

export class ShopifyPredictiveSearchInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ShopifyPredictiveSearchInputError'
  }
}

const DEFAULT_LIMIT = 6
const MAX_LIMIT = 8
const MAX_QUERY_LENGTH = 100

const predictiveSearchQuery = (includeArticles: boolean) => `
  query PredictiveSearch(
    $query: String!
    $limit: Int!
    $country: CountryCode!
    $language: LanguageCode!
  ) @inContext(country: $country, language: $language) {
    predictiveSearch(
      query: $query
      limit: $limit
      limitScope: EACH
      types: [QUERY, PRODUCT, COLLECTION${includeArticles ? ', ARTICLE' : ''}]
      unavailableProducts: LAST
    ) {
      queries {
        text
        styledText
      }
      products {
        id
        handle
        title
        availableForSale
        featuredImage { url altText }
        images(first: 1) { nodes { url altText width height } }
        priceRange { minVariantPrice { amount currencyCode } }
        compareAtPriceRange { minVariantPrice { amount currencyCode } }
        options { name values }
        variants(first: 10) {
          nodes {
            id
            title
            sku
            availableForSale
            price { amount currencyCode }
            compareAtPrice { amount currencyCode }
            selectedOptions { name value }
            image { url altText }
          }
        }
      }
      collections {
        id
        handle
        title
        image { url altText }
      }
      ${includeArticles ? `articles {
        id
        handle
        title
        publishedAt
        image { url altText }
        blog { handle }
      }` : ''}
    }
  }
`

function firstValue(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value
}

export function parseShopifyPredictiveSearchRequest(
  query: Record<string, unknown>,
  options: StorefrontContextOptions = {},
): ShopifyPredictiveSearchRequest {
  const rawQuery = String(firstValue(query.q ?? query.query) ?? '').trim()
  if (!rawQuery) {
    throw new ShopifyPredictiveSearchInputError('q is required')
  }
  if (rawQuery.length > MAX_QUERY_LENGTH) {
    throw new ShopifyPredictiveSearchInputError(`q must be at most ${MAX_QUERY_LENGTH} characters`)
  }

  const rawLimit = String(firstValue(query.limit) ?? '').trim()
  let limit = DEFAULT_LIMIT
  if (rawLimit) {
    const parsed = Number(rawLimit)
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LIMIT) {
      throw new ShopifyPredictiveSearchInputError(`limit must be an integer between 1 and ${MAX_LIMIT}`)
    }
    limit = parsed
  }

  let market
  try {
    market = resolveStorefrontContext({
      country: firstValue(query.country),
      language: firstValue(query.language) ?? firstValue(query.locale),
    }, options)
  }
  catch {
    throw new ShopifyPredictiveSearchInputError('Invalid storefront context')
  }

  return {
    query: rawQuery,
    limit,
    country: market.countryCode,
    language: market.shopifyLanguage,
  }
}

export async function fetchShopifyPredictiveSearch(
  request: ShopifyPredictiveSearchRequest,
  client: StorefrontGraphqlClient,
  blogHandle?: string,
): Promise<PredictiveSearchResult> {
  const payload = await client.query<{ predictiveSearch?: ShopifyPredictiveSearchPayload | null }>(
    predictiveSearchQuery(Boolean(blogHandle)),
    {
      query: request.query,
      limit: request.limit,
      country: request.country,
      language: request.language,
    },
    { timeoutMs: 8_000 },
  )
  return mapShopifyPredictiveSearch(request.query, payload.predictiveSearch, blogHandle)
}
