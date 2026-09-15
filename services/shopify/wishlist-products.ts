import { contentContext } from './content'
import { mapShopifyProductCard, type ShopifyProduct } from '~~/services/adapters/shopify-product.adapter'
import type { StorefrontGraphqlClient } from './storefront.client'
import type { WishlistProducts } from '~~/types/wishlist'
import { validateWishlistIds } from '~~/utils/wishlist'

export const WISHLIST_PRODUCTS_QUERY = `query WishlistProducts($ids: [ID!]!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
  nodes(ids: $ids) { ... on Product {
    id handle title availableForSale featuredImage { url altText }
    priceRange { minVariantPrice { amount currencyCode } }
    compareAtPriceRange { minVariantPrice { amount currencyCode } }
    variants(first: 2) { nodes { id title availableForSale selectedOptions { name value } price { amount currencyCode } compareAtPrice { amount currencyCode } image { url altText } } }
  } }
}`

export async function resolveWishlistProducts(ids: string[], client: StorefrontGraphqlClient, context: { country?: string; language?: string } = {}): Promise<WishlistProducts> {
  const productIds = validateWishlistIds(ids)
  if (!productIds.length) return { products: [], unavailableIds: [] }
  const result = await client.query<{ nodes: Array<ShopifyProduct | null> }>(WISHLIST_PRODUCTS_QUERY, { ids: productIds, ...contentContext(context) })
  if (!Array.isArray(result.nodes)) throw new Error('Products unavailable')
  const products = result.nodes.filter((item): item is ShopifyProduct => !!item?.id && !!item.handle).map(mapShopifyProductCard)
  const byId = new Map(products.map(product => [product.id, product]))
  return {
    products: productIds.flatMap(id => byId.has(id) ? [byId.get(id)!] : []),
    unavailableIds: productIds.filter(id => !byId.has(id)),
  }
}
