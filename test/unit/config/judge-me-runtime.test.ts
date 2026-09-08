import { describe, expect, it } from 'vitest'
import { readJudgeMeRuntimeConfig } from '~~/config/judge-me-runtime'

describe('Judge.me runtime configuration', () => {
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
