import { describe, expect, it } from 'vitest'
import { readJudgeMeRuntimeConfig } from '~~/config/judge-me-runtime'

describe('Judge.me runtime configuration', () => {
  it('uses the Judge.me registered domain when Shopify has been renamed', () => {
    expect(readJudgeMeRuntimeConfig({
      NUXT_SHOPIFY_STORE_DOMAIN: 'ozero-store.myshopify.com',
      NUXT_JUDGEME_SHOP_DOMAIN: ' https://original123.myshopify.com/ ',
      NUXT_JUDGEME_API_TOKEN: ' private-token ',
    })).toEqual({ shopDomain: 'original123.myshopify.com', apiToken: 'private-token' })
  })

  it.each(['', '   '])('falls back to Shopify when the Judge.me domain is blank (%j)', domain => {
    expect(readJudgeMeRuntimeConfig({
      NUXT_SHOPIFY_STORE_DOMAIN: 'https://ozero-store.myshopify.com/',
      NUXT_JUDGEME_SHOP_DOMAIN: domain,
    }).shopDomain).toBe('ozero-store.myshopify.com')
  })

  it('reads the private token and shop domain only from server environment variables', () => {
    expect(readJudgeMeRuntimeConfig({
      NUXT_SHOPIFY_STORE_DOMAIN: 'https://ozero.myshopify.com/',
      NUXT_JUDGEME_API_TOKEN: 'private-token',
    })).toEqual({
      shopDomain: 'ozero.myshopify.com',
      apiToken: 'private-token',
    })
  })
})
