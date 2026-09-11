import { findEnabledStorefrontMarket } from '~~/config/storefront-markets'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { parseShopifyCatalogRequest } from '~~/server/utils/shopify/catalog'
import { mapCustomerVariantOptions, type ShopifyCustomerVariantOption } from '~~/services/adapters/customer-variant-options.adapter'
import type { CustomerVariantOptions } from '~~/types/customer-variant-options'
import type { StorefrontGraphqlClient } from './storefront.client'

export const CUSTOMER_VARIANT_OPTIONS_QUERY = `query CustomerVariantOptions($id: ID!, $after: String, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
  node(id: $id) { ... on Product { id title variants(first: 250, after: $after) { nodes { id title availableForSale } pageInfo { hasNextPage endCursor } } } }
}`

export function parseCustomerVariantOptionsInput(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new CustomerAuthError(400, 'Invalid product options request.')
  const body = value as Record<string, unknown>
  if (Object.keys(body).some(key => !['productIds', 'locale'].includes(key)) || !Array.isArray(body.productIds) || body.productIds.length > 50
    || body.productIds.some(id => typeof id !== 'string' || !/^gid:\/\/shopify\/Product\/\d+$/.test(id))) throw new CustomerAuthError(400, 'Select up to 50 valid products.')
  const market = typeof body.locale === 'string' ? findEnabledStorefrontMarket(body.locale) : undefined
  if (!market) throw new CustomerAuthError(400, 'Invalid storefront locale.')
  const context = parseShopifyCatalogRequest({ operation: 'products', country: market.countryCode, language: market.language.split('-')[0] })
  return { productIds: [...new Set(body.productIds as string[])], country: context.country, language: context.language }
}

interface VariantProduct {
  id: string; title: string
  variants: { nodes: ShopifyCustomerVariantOption[]; pageInfo: { hasNextPage: boolean; endCursor?: string | null } }
}

export async function resolveCustomerVariantOptions(value: unknown, client: StorefrontGraphqlClient): Promise<CustomerVariantOptions> {
  const input = parseCustomerVariantOptionsInput(value)
  const result: CustomerVariantOptions = {}
  const deadline = Date.now() + 30_000
  const unavailable = () => new CustomerAuthError(502, 'Current product options could not be fully loaded. Please try again.')
  async function product(id: string) {
    let after: string | null = null
    const variants: ShopifyCustomerVariantOption[] = []
    for (let page = 0; page < 10; page++) {
      if (Date.now() >= deadline) throw unavailable()
      const data: { node: VariantProduct | null } = await client.query(CUSTOMER_VARIANT_OPTIONS_QUERY, { id, after, country: input.country, language: input.language })
      if (!data.node) { result[id] = []; return }
      if (data.node.id !== id || !Array.isArray(data.node.variants?.nodes)) throw unavailable()
      variants.push(...data.node.variants.nodes)
      if (!data.node.variants.pageInfo.hasNextPage) { result[id] = mapCustomerVariantOptions(data.node.title, variants); return }
      const cursor = data.node.variants.pageInfo.endCursor
      if (!cursor || cursor === after) throw unavailable()
      after = cursor
    }
    throw unavailable()
  }
  // Bound concurrent Storefront work and fully paginate each product; never label a truncated list complete.
  for (let offset = 0; offset < input.productIds.length; offset += 5) await Promise.all(input.productIds.slice(offset, offset + 5).map(product))
  return result
}
