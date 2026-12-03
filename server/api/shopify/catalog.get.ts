import { localizeShopifyContentLinks } from '~~/services/adapters/shopify-menu.adapter'
import { resolveStorefrontContext } from '~~/config/storefront-markets'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import {
  ShopifyConfigurationError,
  ShopifyGraphqlError,
  createConfiguredStorefrontGraphqlClient,
} from '~~/services/shopify/storefront.client'
import { fetchShopifyCatalog } from '~~/services/shopify/catalog'
import {
  parseShopifyCatalogRequest,
  ShopifyCatalogInputError,
} from '~~/server/utils/shopify/catalog'
import { resolveAllowedUsdCountriesForRequest } from '~~/server/utils/shopify/markets'
import { buildStorefrontCacheKey, withStorefrontCache } from '~~/server/utils/shopify/storefront-cache'

function runtimeShopifyConfig(): ShopifyRuntimeConfig {
  const runtime = useRuntimeConfig()
  const shopify = runtime.shopify as Partial<ShopifyRuntimeConfig> | undefined
  return shopify?.storeDomain !== undefined
    ? {
        storeDomain: String(shopify.storeDomain ?? ''),
        storefrontPrivateToken: String(shopify.storefrontPrivateToken ?? ''),
        storefrontApiVersion: String(shopify.storefrontApiVersion ?? ''),
        defaultCurrency: String(shopify.defaultCurrency ?? ''),
        customerAccountClientId: String(shopify.customerAccountClientId ?? ''),
        customerAccountClientSecret: String(shopify.customerAccountClientSecret ?? ''),
        adminApiToken: String(shopify.adminApiToken ?? ''),
      }
    : readShopifyRuntimeConfig(process.env)
}

function catalogCacheTags(
  request: ReturnType<typeof parseShopifyCatalogRequest>,
  result: Awaited<ReturnType<typeof fetchShopifyCatalog>>,
): string[] {
  const tags = ['catalog']
  if (request.operation === 'product') {
    if (request.handle) tags.push(`product:${request.handle}`)
    if (request.productId) tags.push(`product-id:${request.productId}`)
    if ('product' in result && result.product) {
      if (result.product.slug) tags.push(`product:${result.product.slug}`)
      if (result.product.id) tags.push(`product-id:${result.product.id}`)
    }
    return tags
  }
  if (request.operation === 'collection' || request.operation === 'best-sellers') {
    tags.push('collections')
    if (request.handle) tags.push(`collection:${request.handle}`)
  }
  else if (request.operation === 'collections') {
    tags.push('collections')
  }
  else if (request.operation === 'search') {
    tags.push('search')
  }
  const products = 'products' in result ? result.products
    : 'collection' in result && result.collection && 'products' in result.collection ? result.collection.products : []
  for (const item of products) {
    if (item.slug) tags.push(`product:${item.slug}`)
    if (item.id) tags.push(`product-id:${item.id}`)
  }
  return tags
}

export default defineEventHandler(async (event) => {
  try {
    const query = getQuery(event)
    const config = runtimeShopifyConfig()
    const allowedCountries = await resolveAllowedUsdCountriesForRequest(config, query.country)
    const request = parseShopifyCatalogRequest(query, allowedCountries ? { allowedCountries } : {})
    const locale = resolveStorefrontContext({ language: request.language }).locale
    const internalHosts = [config.storeDomain, new URL(String(useRuntimeConfig().public.siteUrl || 'https://localhost')).hostname]

    const cacheKey = buildStorefrontCacheKey({
      domain: config.storeDomain,
      endpoint: 'catalog',
      country: request.country,
      language: request.language,
      params: {
        operation: request.operation,
        handle: request.handle,
        productId: request.productId,
        query: request.query,
        first: request.first,
        after: request.after,
        sortKey: request.sortKey,
        filters: request.filters,
        reverse: request.reverse,
        locale,
      },
    })

    const baseTags = ['catalog']
    if (request.operation === 'product' && request.handle) baseTags.push(`product:${request.handle}`)
    if (request.operation === 'product' && request.productId) baseTags.push(`product-id:${request.productId}`)
    if (request.operation === 'collection' || request.operation === 'best-sellers') {
      baseTags.push('collections')
      if (request.handle) baseTags.push(`collection:${request.handle}`)
    }
    else if (request.operation === 'collections') baseTags.push('collections')
    else if (request.operation === 'search') baseTags.push('search')

    const payload = await withStorefrontCache({
      key: cacheKey,
      ttlSeconds: 300,
      tags: baseTags,
      resolveTags: result => catalogCacheTags(request, result),
      loader: async () => {
        const client = createConfiguredStorefrontGraphqlClient(config)
        return await fetchShopifyCatalog(request, client)
      },
    })

    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
    return localizeShopifyContentLinks(payload, internalHosts, locale)
  }
  catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    if (error instanceof ShopifyCatalogInputError) {
      throw createError({ statusCode: 400, statusMessage: error.message })
    }
    if (error instanceof ShopifyConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: 'Shopify catalog is not configured' })
    }
    if (error instanceof ShopifyGraphqlError) {
      throw createError({ statusCode: 502, statusMessage: 'Shopify catalog is temporarily unavailable' })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify catalog is temporarily unavailable' })
  }
})
