export interface ShopifyRuntimeConfig {
  storeDomain: string
  webhookShopDomain?: string
  checkoutAllowedHosts?: string
  buyerIpHeader?: string
  storefrontPrivateToken: string
  storefrontApiVersion: string
  defaultCurrency: string
  customerAccountClientId: string
  customerAccountClientSecret: string
  adminApiToken: string
  adminApiVersion?: string
  adminClientId?: string
  adminClientSecret?: string
}

export interface ShopifyEndpointConfig {
  storeDomain: string
  storefrontApiVersion: string
}

const DEFAULT_STOREFRONT_API_VERSION = '2026-07'
const DEFAULT_CURRENCY = 'USD'

function valueOf(env: Record<string, unknown>, key: string): string {
  return String(env[key] ?? '').trim()
}

function normalizeCurrency(value: string): string {
  const normalized = value.toUpperCase()
  return /^[A-Z]{3}$/.test(normalized) ? normalized : DEFAULT_CURRENCY
}

export function normalizeShopifyDomain(value: string): string {
  const input = value.trim()
  if (!input) return ''

  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`)
    return url.hostname
  } catch {
    return input.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  }
}

export function readShopifyRuntimeConfig(env: Record<string, unknown> = process.env): ShopifyRuntimeConfig {
  return {
    storeDomain: normalizeShopifyDomain(valueOf(env, 'NUXT_SHOPIFY_STORE_DOMAIN')),
    webhookShopDomain: normalizeShopifyDomain(valueOf(env, 'NUXT_SHOPIFY_WEBHOOK_SHOP_DOMAIN')),
    checkoutAllowedHosts: valueOf(env, 'NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS'),
    buyerIpHeader: valueOf(env, 'NUXT_SHOPIFY_BUYER_IP_HEADER'),
    storefrontPrivateToken: valueOf(env, 'NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN'),
    storefrontApiVersion: valueOf(env, 'NUXT_SHOPIFY_STOREFRONT_API_VERSION') || DEFAULT_STOREFRONT_API_VERSION,
    defaultCurrency: normalizeCurrency(valueOf(env, 'NUXT_SHOPIFY_DEFAULT_CURRENCY') || DEFAULT_CURRENCY),
    customerAccountClientId: valueOf(env, 'NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID'),
    customerAccountClientSecret: valueOf(env, 'NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_SECRET'),
    adminApiToken: valueOf(env, 'NUXT_SHOPIFY_ADMIN_API_TOKEN'),
    adminApiVersion: valueOf(env, 'NUXT_SHOPIFY_ADMIN_API_VERSION') || '2026-07',
    adminClientId: valueOf(env, 'NUXT_SHOPIFY_ADMIN_CLIENT_ID'),
    adminClientSecret: valueOf(env, 'NUXT_SHOPIFY_ADMIN_CLIENT_SECRET'),
  }
}

export function buildStorefrontApiUrl(config: ShopifyEndpointConfig): string {
  const domain = normalizeShopifyDomain(config.storeDomain)
  return `https://${domain}/api/${config.storefrontApiVersion}/graphql.json`
}
