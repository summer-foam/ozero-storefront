import { describe, expect, it } from 'vitest'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { createCustomerClient } from '~~/services/shopify/customer'
import { createAuthTransaction } from '~~/server/utils/shopify/customer-auth'

describe('Shopify OAuth exchange', () => {
  it('checks the ID token signature and nonce before loading the customer', async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256')
    const jwk = { ...await exportJWK(publicKey), kid: 'test' }
    const tx = createAuthTransaction('/account/favorites')
    let nonce = 'wrong'
    let customerRequests = 0
    const config = { storeDomain: 'https://test.myshopify.com/', customerAccountClientId: 'client', customerAccountClientSecret: 'secret', siteOrigin: 'https://shop.test' }
    const fetcher = async (url: string, options?: { headers?: Record<string, string>; body?: URLSearchParams }) => {
      if (url.endsWith('openid-configuration')) return { issuer: 'https://shopify.com/authentication/1', authorization_endpoint: 'https://accounts.test/authorize', token_endpoint: 'https://accounts.test/token', end_session_endpoint: 'https://accounts.test/logout', jwks_uri: 'https://accounts.test/jwks' }
      if (url.endsWith('customer-account-api')) return { graphql_api: 'https://accounts.test/customer/api/2026-07/graphql' }
      if (url.endsWith('/jwks')) return { keys: [jwk] }
      if (url.endsWith('/token')) {
        expect(options.headers.Authorization).toBe(`Basic ${Buffer.from('client:secret').toString('base64')}`)
        expect(new URLSearchParams(options.body).get('code_verifier')).toBe(tx.verifier)
        return { access_token: 'access', refresh_token: 'refresh', expires_in: 3600,
          id_token: await new SignJWT({ nonce }).setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer('https://shopify.com/authentication/1').setAudience('client').setSubject('subject').setIssuedAt().setExpirationTime('5m').sign(privateKey) }
      }
      customerRequests++
      expect(options.headers.Authorization).toBe('access')
      return { data: { customer: { id: 'gid://shopify/Customer/1', emailAddress: { emailAddress: 'buyer@example.test' } } } }
    }
    const client = createCustomerClient(config, fetcher as Parameters<typeof createCustomerClient>[1])
    await expect(client.exchange('code', tx)).rejects.toThrow()
    expect(customerRequests).toBe(0)
    nonce = tx.nonce
    const session = await client.exchange('code', tx)
    expect(session.user).toEqual({ id: 'gid://shopify/Customer/1', email: 'buyer@example.test' })
    expect(session.refreshToken).toBe('refresh')
  })
  it('retains rotated refresh credentials without a subsequent identity request', async () => {
    const config = { storeDomain: 'test.myshopify.com', customerAccountClientId: 'client', customerAccountClientSecret: 'secret', siteOrigin: 'https://shop.test' }
    const fetcher = async (url: string) => {
      if (url.endsWith('openid-configuration')) return { issuer: 'https://shopify.com/authentication/1', authorization_endpoint: 'https://accounts.test/authorize', token_endpoint: 'https://accounts.test/token', end_session_endpoint: 'https://accounts.test/logout', jwks_uri: 'https://accounts.test/jwks' }
      if (url.endsWith('/token')) return { access_token: 'new-access', refresh_token: 'rotated', expires_in: 3600 }
      throw new Error('Identity endpoint offline')
    }
    const session = { sessionKey: 'binding', accessToken: 'old', refreshToken: 'consumed', idToken: 'id', tokenExpiresAt: 0, expiresAt: Date.now() + 120000, user: { id: 'gid://shopify/Customer/1', email: '' } }
    expect(await createCustomerClient(config, fetcher as Parameters<typeof createCustomerClient>[1]).refresh(session)).toMatchObject({ refreshToken: 'rotated', user: session.user, sessionKey: 'binding' })
  })
})
