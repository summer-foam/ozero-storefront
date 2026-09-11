import { $fetch } from 'ofetch'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../msw/server'
import { createShopifyAdminClient } from '../../../server/utils/shopify/admin'

describe('private Shopify Admin client', () => {
  it('requires server credentials and a Shopify domain', () => {
    expect(() => createShopifyAdminClient({ storeDomain: 'test.myshopify.com' }, $fetch)).toThrow(/configured/)
    expect(() => createShopifyAdminClient({ storeDomain: 'attacker.example', adminApiToken: 'secret' }, $fetch)).toThrow(/configured/)
  })

  it('shares token acquisition, caches it, and renews before expiry', async () => {
    let now = 0
    let tokenRequests = 0
    const tokens: string[] = []
    server.use(
      http.post('https://newsletter-test.myshopify.com/admin/oauth/access_token', async ({ request }) => {
        expect(request.headers.get('content-type')).toContain('application/x-www-form-urlencoded')
        expect(Object.fromEntries(new URLSearchParams(await request.text()))).toEqual({ grant_type: 'client_credentials', client_id: 'client', client_secret: 'secret' })
        tokenRequests++
        return HttpResponse.json({ access_token: `token-${tokenRequests}`, expires_in: 120 })
      }),
      http.post('https://newsletter-test.myshopify.com/admin/api/2026-07/graphql.json', ({ request }) => {
        tokens.push(request.headers.get('x-shopify-access-token')!)
        return HttpResponse.json({ data: { value: true } })
      }),
    )
    const client = createShopifyAdminClient({ storeDomain: 'newsletter-test.myshopify.com', adminClientId: 'client', adminClientSecret: 'secret' }, $fetch, () => now)
    await Promise.all([client.request('query Test { shop { id } }'), client.request('query Test { shop { id } }')])
    expect(tokenRequests).toBe(1)
    now = 61_000
    await client.request('query Test { shop { id } }')
    expect(tokens).toEqual(['token-1', 'token-1', 'token-2'])
  })

  it('does not retry mutations automatically or expose credentials on an HTTP failure', async () => {
    let calls = 0
    server.use(http.post('https://newsletter-test.myshopify.com/admin/api/2026-07/graphql.json', () => {
      calls++
      return HttpResponse.json({ detail: 'secret' }, { status: 503 })
    }))
    const client = createShopifyAdminClient({ storeDomain: 'newsletter-test.myshopify.com', adminApiToken: 'secret' }, $fetch)
    await expect(client.request('mutation Test { noop }')).rejects.toThrow('Shopify newsletter is temporarily unavailable')
    expect(calls).toBe(1)
  })
})
