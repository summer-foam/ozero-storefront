import { normalizeShopifyDomain } from './shopify-runtime'

export interface JudgeMeRuntimeConfig {
  shopDomain: string
  apiToken: string
}

export function readJudgeMeRuntimeConfig(env: Record<string, unknown> = process.env): JudgeMeRuntimeConfig {
  const judgeMeDomain = String(env.NUXT_JUDGEME_SHOP_DOMAIN ?? '').trim()
  return {
    shopDomain: normalizeShopifyDomain(judgeMeDomain || String(env.NUXT_SHOPIFY_STORE_DOMAIN ?? '')),
    apiToken: String(env.NUXT_JUDGEME_API_TOKEN ?? '').trim(),
  }
}
