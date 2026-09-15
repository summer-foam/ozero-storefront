import type { SitemapUrl } from '@nuxtjs/sitemap'
import {
  DEFAULT_STOREFRONT_LOCALE,
  INDEXABLE_STOREFRONT_MARKETS,
  localizeStorefrontPath,
  type EnabledStorefrontMarket,
} from '~~/config/storefront-markets'
import { toShopifyLanguageCode } from '~~/services/api/shopify'
import { mapShopifySitemapProduct, type ShopifySitemapProduct } from '~~/services/adapters/shopify-sitemap.adapter'
import type { StorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import type { SitemapProduct } from '~~/types/sitemap'

export const SHOPIFY_PRODUCT_SITEMAP_QUERY = `
  query ProductSitemap($first: Int!, $after: String, $country: CountryCode!, $language: LanguageCode!)
  @inContext(country: $country, language: $language) {
    products(first: $first, after: $after, sortKey: ID) {
      nodes { id handle updatedAt }
      pageInfo { hasNextPage endCursor }
    }
  }
`

interface ProductSitemapPayload {
  products?: {
    nodes?: ShopifySitemapProduct[]
    pageInfo?: { hasNextPage: boolean; endCursor?: string | null }
  } | null
}

async function fetchMarketProducts(client: StorefrontGraphqlClient, market: EnabledStorefrontMarket) {
  const products = new Map<string, SitemapProduct>()
  const cursors = new Set<string>()
  let after: string | null = null
  while (true) {
    const data: ProductSitemapPayload = await client.query(SHOPIFY_PRODUCT_SITEMAP_QUERY, {
      first: 250,
      after,
      country: market.countryCode,
      language: toShopifyLanguageCode(market.language),
    })
    const connection = data?.products
    if (!Array.isArray(connection?.nodes) || typeof connection?.pageInfo?.hasNextPage !== 'boolean') {
      throw new Error('Invalid Shopify sitemap product connection')
    }
    for (const raw of connection.nodes) {
      const product = mapShopifySitemapProduct(raw)
      if (product) products.set(product.id, product)
    }
    if (!connection.pageInfo.hasNextPage) break
    const cursor = connection.pageInfo.endCursor
    if (!cursor || cursors.has(cursor)) throw new Error('Invalid Shopify sitemap pagination cursor')
    cursors.add(cursor)
    after = cursor
  }
  return [...products.values()]
}

export async function fetchShopifyProductSitemap(client: StorefrontGraphqlClient): Promise<SitemapUrl[]> {
  const markets = await Promise.all(INDEXABLE_STOREFRONT_MARKETS.map(async market => ({
    market,
    products: await fetchMarketProducts(client, market),
  })))
  const localized = markets.flatMap(({ market, products }) => products.map(product => ({
    ...product,
    market,
    loc: localizeStorefrontPath(`/product/${product.slug}`, market.locale),
  })))
  const alternativesById = new Map<string, Array<{ hreflang: string; href: string }>>()
  for (const product of localized) {
    const alternatives = alternativesById.get(product.id) ?? []
    alternatives.push({ hreflang: product.market.language, href: product.loc })
    alternativesById.set(product.id, alternatives)
  }
  for (const product of localized) {
    if (product.market.locale === DEFAULT_STOREFRONT_LOCALE) {
      alternativesById.get(product.id)!.push({ hreflang: 'x-default', href: product.loc })
    }
  }
  return localized.map(product => ({
    loc: product.loc,
    ...(product.lastmod ? { lastmod: product.lastmod } : {}),
    changefreq: 'weekly' as const,
    priority: 0.8 as const,
    // Explicit market URLs prevent auto-expansion into unpublished markets.
    _i18nTransform: false,
    alternatives: alternativesById.get(product.id)!,
  })).sort((a, b) => a.loc.localeCompare(b.loc))
}
