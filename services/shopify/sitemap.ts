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

export const SHOPIFY_COLLECTION_SITEMAP_QUERY = `
  query CollectionSitemap($first: Int!, $after: String, $country: CountryCode!, $language: LanguageCode!)
  @inContext(country: $country, language: $language) {
    collections(first: $first, after: $after, sortKey: ID) {
      nodes { id handle updatedAt }
      pageInfo { hasNextPage endCursor }
    }
  }
`

export const SHOPIFY_ARTICLE_SITEMAP_QUERY = `
  query ArticleSitemap($first: Int!, $after: String, $country: CountryCode!, $language: LanguageCode!)
  @inContext(country: $country, language: $language) {
    articles(first: $first, after: $after, sortKey: PUBLISHED_AT, reverse: true) {
      nodes { id handle publishedAt }
      pageInfo { hasNextPage endCursor }
    }
  }
`

interface SitemapConnectionPayload {
  products?: {
    nodes?: ShopifySitemapProduct[]
    pageInfo?: { hasNextPage: boolean; endCursor?: string | null }
  } | null
  collections?: {
    nodes?: ShopifySitemapProduct[]
    pageInfo?: { hasNextPage: boolean; endCursor?: string | null }
  } | null
  articles?: {
    nodes?: Array<{ id?: string | null; handle?: string | null; publishedAt?: string | null }>
    pageInfo?: { hasNextPage: boolean; endCursor?: string | null }
  } | null
}

async function fetchMarketNodes(
  client: StorefrontGraphqlClient,
  market: EnabledStorefrontMarket,
  query: string,
  field: 'products' | 'collections' | 'articles',
): Promise<SitemapProduct[]> {
  const entries = new Map<string, SitemapProduct>()
  const cursors = new Set<string>()
  let after: string | null = null
  while (true) {
    const data: SitemapConnectionPayload = await client.query(query, {
      first: 250,
      after,
      country: market.countryCode,
      language: toShopifyLanguageCode(market.language),
    })
    const connection = data?.[field]
    if (!Array.isArray(connection?.nodes) || typeof connection?.pageInfo?.hasNextPage !== 'boolean') {
      throw new Error(`Invalid Shopify sitemap ${field} connection`)
    }
    for (const raw of connection.nodes) {
      const normalized = field === 'articles'
        ? { id: raw?.id, handle: raw?.handle, updatedAt: (raw as { publishedAt?: string | null })?.publishedAt }
        : raw as ShopifySitemapProduct
      const entry = mapShopifySitemapProduct(normalized)
      if (entry) entries.set(entry.id, entry)
    }
    if (!connection.pageInfo.hasNextPage) break
    const cursor = connection.pageInfo.endCursor
    if (!cursor || cursors.has(cursor)) throw new Error('Invalid Shopify sitemap pagination cursor')
    cursors.add(cursor)
    after = cursor
  }
  return [...entries.values()]
}

function buildLocalizedSitemapUrls(
  markets: Array<{ market: EnabledStorefrontMarket; items: SitemapProduct[] }>,
  pathPrefix: string,
  priority: 0.7 | 0.8,
): SitemapUrl[] {
  const localized = markets.flatMap(({ market, items }) => items.map(item => ({
    ...item,
    market,
    loc: localizeStorefrontPath(`${pathPrefix}/${item.slug}`, market.locale),
  })))
  const alternativesById = new Map<string, Array<{ hreflang: string; href: string }>>()
  for (const item of localized) {
    const alternatives = alternativesById.get(item.id) ?? []
    alternatives.push({ hreflang: item.market.language, href: item.loc })
    alternativesById.set(item.id, alternatives)
  }
  for (const item of localized) {
    if (item.market.locale === DEFAULT_STOREFRONT_LOCALE) {
      alternativesById.get(item.id)!.push({ hreflang: 'x-default', href: item.loc })
    }
  }
  return localized.map(item => ({
    loc: item.loc,
    ...(item.lastmod ? { lastmod: item.lastmod } : {}),
    changefreq: 'weekly' as const,
    priority,
    // Explicit market URLs prevent auto-expansion into unpublished markets.
    _i18nTransform: false,
    alternatives: alternativesById.get(item.id)!,
  }))
}

export async function fetchShopifyProductSitemap(client: StorefrontGraphqlClient): Promise<SitemapUrl[]> {
  const markets = await Promise.all(INDEXABLE_STOREFRONT_MARKETS.map(async market => ({
    market,
    items: await fetchMarketNodes(client, market, SHOPIFY_PRODUCT_SITEMAP_QUERY, 'products'),
  })))
  return buildLocalizedSitemapUrls(markets, '/product', 0.8).sort((a, b) => a.loc.localeCompare(b.loc))
}

export async function fetchShopifyStorefrontSitemap(client: StorefrontGraphqlClient): Promise<SitemapUrl[]> {
  const [productMarkets, collectionMarkets, articleMarkets] = await Promise.all([
    Promise.all(INDEXABLE_STOREFRONT_MARKETS.map(async market => ({
      market,
      items: await fetchMarketNodes(client, market, SHOPIFY_PRODUCT_SITEMAP_QUERY, 'products'),
    }))),
    Promise.all(INDEXABLE_STOREFRONT_MARKETS.map(async market => ({
      market,
      items: await fetchMarketNodes(client, market, SHOPIFY_COLLECTION_SITEMAP_QUERY, 'collections'),
    }))),
    Promise.all(INDEXABLE_STOREFRONT_MARKETS.map(async market => ({
      market,
      items: await fetchMarketNodes(client, market, SHOPIFY_ARTICLE_SITEMAP_QUERY, 'articles').catch(() => [] as SitemapProduct[]),
    }))),
  ])

  return [
    ...buildLocalizedSitemapUrls(productMarkets, '/product', 0.8),
    ...buildLocalizedSitemapUrls(collectionMarkets, '/collections', 0.7),
    ...buildLocalizedSitemapUrls(articleMarkets, '/blog', 0.7),
  ].sort((a, b) => a.loc.localeCompare(b.loc))
}
