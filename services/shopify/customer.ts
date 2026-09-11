import { createLocalJWKSet, jwtVerify, type JSONWebKeySet } from 'jose'
import { randomBytes } from 'node:crypto'
import { normalizeShopifyDomain } from '~~/config/shopify-runtime'
import { mapShopifyCustomerIdentity, type ShopifyCustomerIdentity } from '~~/services/adapters/shopify-customer.adapter'
import { CustomerAuthError, type AuthTransaction } from '~~/server/utils/shopify/customer-auth'
import type { AuthUser } from '~~/types/auth'

export interface CustomerClientConfig {
  storeDomain: string; customerAccountClientId: string; customerAccountClientSecret: string; siteOrigin: string
}
export interface CustomerServerSession {
  accessToken: string; refreshToken: string; idToken: string; tokenExpiresAt: number; expiresAt: number; user: AuthUser; sessionKey: string; issuedAt?: number
}
interface Discovery {
  issuer: string; authorization_endpoint: string; token_endpoint: string; end_session_endpoint: string; jwks_uri: string
}
interface TokenResponse { access_token: string; refresh_token?: string; id_token?: string; expires_in: number }
export const CUSTOMER_IDENTITY_QUERY = `query CustomerIdentity { customer { id emailAddress { emailAddress } } }`

export function createCustomerClient(config: CustomerClientConfig, fetcher: typeof $fetch = $fetch) {
  const domain = normalizeShopifyDomain(config.storeDomain)
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(domain) || !config.customerAccountClientId) {
    throw new CustomerAuthError(503, 'Shopify sign-in is not configured.')
  }
  const callback = `${config.siteOrigin}/api/shopify/auth/callback`
  const httpsUrl = (value: string) => {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid Shopify endpoint')
    return url.toString()
  }
  async function discovery(): Promise<Discovery> {
    const data = await fetcher<Discovery>(`https://${domain}/.well-known/openid-configuration`, { timeout: 10000, retry: 0 })
    // Endpoints come only from Shopify's TLS-protected discovery response, never the caller.
    for (const key of ['issuer', 'authorization_endpoint', 'token_endpoint', 'end_session_endpoint', 'jwks_uri'] as const) httpsUrl(data[key])
    return data
  }
  async function token(parameters: Record<string, string>, endpoints: Discovery): Promise<TokenResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' }
    if (config.customerAccountClientSecret) headers.Authorization = `Basic ${Buffer.from(`${config.customerAccountClientId}:${config.customerAccountClientSecret}`).toString('base64')}`
    try {
      const result = await fetcher<TokenResponse>(endpoints.token_endpoint, {
        method: 'POST', retry: 0, timeout: 10000, headers,
        body: new URLSearchParams({ client_id: config.customerAccountClientId, ...parameters }).toString(),
      })
      if (!result.access_token || !Number.isFinite(result.expires_in) || result.expires_in <= 0) throw new Error('Invalid token response')
      return result
    } catch (error) {
      const status = (error as { status?: number }).status
      if (status === 400 || status === 401) throw new CustomerAuthError(401, 'Please sign in again.')
      throw new CustomerAuthError(502, 'Shopify sign-in is temporarily unavailable.')
    }
  }
  async function identity(accessToken: string): Promise<AuthUser> {
    const api = await fetcher<{ graphql_api: string }>(`https://${domain}/.well-known/customer-account-api`, { timeout: 10000, retry: 0 })
    try {
      const result = await fetcher<{ data?: { customer: ShopifyCustomerIdentity | null }; errors?: unknown[] }>(httpsUrl(api.graphql_api), {
        method: 'POST', retry: 0, timeout: 10000,
        headers: { Authorization: accessToken }, body: { query: CUSTOMER_IDENTITY_QUERY },
      })
      if (result.errors?.length || !result.data) throw new Error('Customer query failed')
      return mapShopifyCustomerIdentity(result.data.customer)
    } catch (error) {
      if ((error as { status?: number }).status === 401) throw new CustomerAuthError(401, 'Please sign in again.')
      throw new CustomerAuthError(502, 'Your account is temporarily unavailable.')
    }
  }
  async function exchange(code: string, tx: AuthTransaction): Promise<CustomerServerSession> {
    const endpoints = await discovery()
    const result = await token({ grant_type: 'authorization_code', code, redirect_uri: callback, code_verifier: tx.verifier }, endpoints)
    if (!result.id_token || !result.refresh_token) throw new CustomerAuthError(502, 'Use Customer Account API credentials from the Headless channel.')
    const jwks = await fetcher<JSONWebKeySet>(endpoints.jwks_uri, { retry: 0, timeout: 10000 })
    try {
      const verified = await jwtVerify(result.id_token, createLocalJWKSet(jwks), {
        issuer: endpoints.issuer, audience: config.customerAccountClientId, algorithms: ['RS256'], requiredClaims: ['exp', 'iat', 'sub', 'nonce'],
      })
      if (verified.payload.nonce !== tx.nonce) throw new Error('Nonce mismatch')
    } catch { throw new CustomerAuthError(400, 'Invalid sign-in response. Please try again.') }
    return {
      accessToken: result.access_token, refreshToken: result.refresh_token, idToken: result.id_token,
      sessionKey: randomBytes(24).toString('base64url'),
      issuedAt: tx.issuedAt ?? tx.expiresAt - 10 * 60_000,
      tokenExpiresAt: Date.now() + result.expires_in * 1000, expiresAt: Date.now() + 7 * 86400_000,
      user: await identity(result.access_token),
    }
  }
  async function refresh(session: CustomerServerSession): Promise<CustomerServerSession> {
    const result = await token({ grant_type: 'refresh_token', refresh_token: session.refreshToken }, await discovery())
    // A refresh grant belongs to the already verified customer. Do not make another
    // fallible request before persisting rotated refresh credentials.
    return { ...session, accessToken: result.access_token, refreshToken: result.refresh_token || session.refreshToken,
      idToken: result.id_token || session.idToken, tokenExpiresAt: Date.now() + result.expires_in * 1000 }
  }
  return { discovery, exchange, refresh, identity, callback }
}
