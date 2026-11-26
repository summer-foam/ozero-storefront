import { createError, defineEventHandler, getQuery, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { readShopifyRuntimeConfig, type ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { resolveStorefrontContext } from '~~/config/storefront-markets'
import { readStorefrontMarkets } from '~~/server/utils/shopify/markets'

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

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const rawLanguage = Array.isArray(query.language)
    ? query.language[0]
    : (query.language ?? (Array.isArray(query.locale) ? query.locale[0] : query.locale))

  let shopifyLanguage = 'EN'
  if (rawLanguage !== undefined) {
    try {
      shopifyLanguage = resolveStorefrontContext({ language: rawLanguage }).shopifyLanguage
    }
    catch {
      setResponseHeader(event, 'cache-control', 'no-store')
      throw createError({ statusCode: 400, statusMessage: 'Invalid storefront language' })
    }
  }

  const payload = await readStorefrontMarkets(runtimeShopifyConfig(), shopifyLanguage)
  setResponseHeader(
    event,
    'cache-control',
    payload.source === 'shopify' ? 'public, max-age=60, s-maxage=300' : 'no-store',
  )
  return payload
})
