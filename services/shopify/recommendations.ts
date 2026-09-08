import { mapShopifyProductCard, type ShopifyProduct } from '~~/services/adapters/shopify-product.adapter'
import type { ProductCard } from '~~/types/product'
import type { StorefrontGraphqlClient } from './storefront.client'

export interface ShopifyProductRecommendationsRequest {
  productId: string
  country?: string
  language?: string
}

interface ShopifyProductRecommendationsPayload {
  productRecommendations?: ShopifyProduct[] | null
}

const PRODUCT_FIELDS = `
  id
  handle
  title
  availableForSale
  featuredImage { url altText }
  images(first: 2) { nodes { url altText } }
  priceRange { minVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount currencyCode } }
  variants(first: 2) {
    nodes {
      id
      title
      availableForSale
      price { amount currencyCode }
      compareAtPrice { amount currencyCode }
      selectedOptions { name value }
    }
  }
`

const RECOMMENDATIONS_QUERY = `query ProductRecommendations(
  $productId: ID!
  $country: CountryCode
  $language: LanguageCode
) @inContext(country: $country, language: $language) {
  productRecommendations(productId: $productId) {${PRODUCT_FIELDS}
  }
}`

export async function fetchShopifyProductRecommendations(
  request: ShopifyProductRecommendationsRequest,
  client: StorefrontGraphqlClient,
): Promise<ProductCard[]> {
  const payload = await client.query<ShopifyProductRecommendationsPayload>(RECOMMENDATIONS_QUERY, {
    productId: request.productId,
    country: request.country,
    language: request.language,
  })
  return (payload.productRecommendations ?? []).map(mapShopifyProductCard).filter(product => Boolean(product.id))
}
