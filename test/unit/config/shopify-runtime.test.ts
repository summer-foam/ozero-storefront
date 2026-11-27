import { describe, expect, it } from 'vitest'
import {
  buildStorefrontApiUrl,
  readShopifyRuntimeConfig,
} from '~~/config/shopify-runtime'

describe('Shopify runtime configuration', () => {
  it('reads private Shopify settings without exposing them as public config', () => {
    const config = readShopifyRuntimeConfig({
      NUXT_SHOPIFY_STORE_DOMAIN: 'ozero.myshopify.com',
      NUXT_SHOPIFY_WEBHOOK_SHOP_DOMAIN: 'https://gv1j1n-cf.myshopify.com/',
      NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN: 'private-token',
      NUXT_SHOPIFY_STOREFRONT_API_VERSION: '2026-07',
      NUXT_SHOPIFY_DEFAULT_CURRENCY: 'usd',
      NUXT_SHOPIFY_ADMIN_CLIENT_ID: 'admin-client',
      NUXT_SHOPIFY_ADMIN_CLIENT_SECRET: 'admin-secret',
    })

    expect(config).toEqual({
      storeDomain: 'ozero.myshopify.com',
      webhookShopDomain: 'gv1j1n-cf.myshopify.com',
      checkoutAllowedHosts: '',
      buyerIpHeader: '',
      storefrontPrivateToken: 'private-token',
      storefrontApiVersion: '2026-07',
      defaultCurrency: 'USD',
      customerAccountClientId: '',
      customerAccountClientSecret: '',
      adminApiToken: '',
      adminApiVersion: '2026-07',
      adminClientId: 'admin-client',
      adminClientSecret: 'admin-secret',
    })
  })

  it('uses safe defaults when Shopify variables are not configured', () => {
    expect(readShopifyRuntimeConfig({})).toMatchObject({
      storefrontApiVersion: '2026-07',
      defaultCurrency: 'USD',
      storefrontPrivateToken: '',
    })
  })

  it('builds the versioned Storefront GraphQL endpoint', () => {
    expect(buildStorefrontApiUrl({
      storeDomain: 'https://ozero.myshopify.com/',
      storefrontApiVersion: '2026-07',
    })).toBe('https://ozero.myshopify.com/api/2026-07/graphql.json')
  })
})
