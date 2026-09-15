import { describe, expect, it, vi } from 'vitest'
import {
  ShopifyGraphqlError,
  createStorefrontGraphqlClient,
} from '~~/services/shopify/storefront.client'

it('rejects a fallback Shopify context instead of caching it under the requested country', async () => {
  const client = createStorefrontGraphqlClient({ endpoint: 'https://test.myshopify.com/api/2026-07/graphql.json', token: 'test', fetcher: async () => ({
    data: { products: [] }, extensions: { context: { country: 'US', language: 'EN' } },
  }) })
  await expect(client.query('query Products { products { nodes { id } } }', { country: 'KR', language: 'KO' })).rejects.toThrow('unexpected storefront context')
})

describe('Shopify Storefront GraphQL client', () => {
  it('keeps buyer IP scoped to each request client', async () => {
    const fetcher = vi.fn().mockResolvedValue({ data: { shop: { name: 'OZERO' } } })
    const options = { endpoint: 'https://ozero.myshopify.com/api/2026-07/graphql.json', token: 'private', fetcher }
    await createStorefrontGraphqlClient({ ...options, buyerIp: '203.0.113.8' }).query('query { shop { name } }')
    await createStorefrontGraphqlClient(options).query('query { shop { name } }')
    expect(fetcher.mock.calls[0]![1].headers['Shopify-Storefront-Buyer-IP']).toBe('203.0.113.8')
    expect(fetcher.mock.calls[1]![1].headers).not.toHaveProperty('Shopify-Storefront-Buyer-IP')
  })
  it('sends a private Storefront token with the server-side authentication header', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      data: { shop: { name: 'OZERO' } },
    })
    const client = createStorefrontGraphqlClient({
      endpoint: 'https://ozero.myshopify.com/api/2026-07/graphql.json',
      token: 'private-token',
      fetcher,
    })

    await expect(client.query<{ shop: { name: string } }>(
      'query Shop { shop { name } }',
      { country: 'US' },
    )).resolves.toEqual({ shop: { name: 'OZERO' } })

    expect(fetcher).toHaveBeenCalledWith(
      'https://ozero.myshopify.com/api/2026-07/graphql.json',
      expect.objectContaining({
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'Shopify-Storefront-Private-Token': 'private-token',
        },
        body: {
          query: 'query Shop { shop { name } }',
          variables: { country: 'US' },
        },
      }),
    )
  })

  it('turns GraphQL errors into a typed request error', async () => {
    const client = createStorefrontGraphqlClient({
      endpoint: 'https://ozero.myshopify.com/api/2026-07/graphql.json',
      token: 'private-token',
      fetcher: vi.fn().mockResolvedValue({
        errors: [{ message: 'Unknown field' }],
      }),
    })

    await expect(client.query('query Broken { unknown }')).rejects.toBeInstanceOf(ShopifyGraphqlError)
  })

  it('rejects an unconfigured private token before making a request', async () => {
    const fetcher = vi.fn()
    expect(() => createStorefrontGraphqlClient({
      endpoint: 'https://ozero.myshopify.com/api/2026-07/graphql.json',
      token: '',
      fetcher,
    })).toThrow(/token/i)
    expect(fetcher).not.toHaveBeenCalled()
  })
})
