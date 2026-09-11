import { jwtVerify } from 'jose'
import { getHeader, setResponseHeader, type H3Event } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { normalizeShopifyDomain } from '~~/config/shopify-runtime'
import { CustomerAuthError } from './customer-auth'
import { privateCustomerResponse } from './customer-session'
import type { ShopifyAdminClient, ShopifyAdminConfig } from './admin'

/** ID tokens prove identity; only an online access token carries staff permissions. */
export async function authenticateMerchant(
  idToken: string,
  config: ShopifyAdminConfig,
  fetcher: typeof $fetch = $fetch,
): Promise<ShopifyAdminClient> {
  const domain = normalizeShopifyDomain(config.storeDomain)
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(domain) || !config.adminClientId || !config.adminClientSecret) {
    throw new CustomerAuthError(503, 'Merchant access is not configured.')
  }
  let staffId: string
  try {
    const { payload } = await jwtVerify(idToken, new TextEncoder().encode(config.adminClientSecret), {
      algorithms: ['HS256'], audience: config.adminClientId,
      issuer: `https://${domain}/admin`, requiredClaims: ['exp', 'nbf', 'iat', 'sub', 'dest'],
    })
    if (payload.dest !== `https://${domain}` || !/^\d+$/.test(payload.sub || '')) throw new Error('Invalid merchant')
    staffId = payload.sub!
  }
  catch { throw new CustomerAuthError(401, 'Open this page from your Shopify admin.') }

  let onlineToken: string
  try {
    const result = await fetcher<{ access_token: string; expires_in: number; associated_user: { id: string | number } }>(`https://${domain}/admin/oauth/access_token`, {
      method: 'POST', retry: 0, timeout: 10000,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.adminClientId, client_secret: config.adminClientSecret,
        grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
        subject_token: idToken, subject_token_type: 'urn:ietf:params:oauth:token-type:id_token',
        requested_token_type: 'urn:shopify:params:oauth:token-type:online-access-token',
      }),
    })
    if (!result.access_token || result.expires_in <= 0 || String(result.associated_user?.id) !== staffId) {
      throw new CustomerAuthError(401, 'Merchant verification failed. Reopen the app.')
    }
    onlineToken = result.access_token
  }
  catch (error) {
    if (error instanceof CustomerAuthError) throw error
    const status = (error as { statusCode?: number; status?: number }).statusCode ?? (error as { status?: number }).status
    throw new CustomerAuthError(status === 400 || status === 401 ? 401 : 502, 'Merchant verification is temporarily unavailable.')
  }
  const version = config.adminApiVersion || '2026-07'
  if (!/^20\d{2}-(01|04|07|10)$/.test(version)) throw new CustomerAuthError(503, 'Invalid Shopify API version.')
  return {
    async request<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
      try {
        const response = await fetcher<{ data?: T; errors?: Array<{ extensions?: { code?: string } }> }>(`https://${domain}/admin/api/${version}/graphql.json`, {
          method: 'POST', retry: 0, timeout: 15000,
          headers: { 'X-Shopify-Access-Token': onlineToken }, body: { query, variables },
        })
        if (response.errors?.some(error => error.extensions?.code === 'ACCESS_DENIED')) throw new CustomerAuthError(403, 'Your Shopify staff permissions do not allow this action.')
        if (response.errors?.length || !response.data) throw new CustomerAuthError(502, 'Shopify could not complete the operation. Check its status before retrying.')
        return response.data
      }
      catch (error) {
        if (error instanceof CustomerAuthError) throw error
        const status = (error as { statusCode?: number; status?: number }).statusCode ?? (error as { status?: number }).status
        throw new CustomerAuthError(status === 403 ? 403 : status === 401 ? 401 : 502,
          status === 403 ? 'Your Shopify staff permissions do not allow this action.' : 'Shopify could not confirm the operation. Check its status before retrying.')
      }
    },
  }
}

export async function requireMerchantClient(event: H3Event): Promise<ShopifyAdminClient> {
  privateCustomerResponse(event)
  const bearer = getHeader(event, 'authorization') || ''
  if (!bearer.startsWith('Bearer ') || bearer.length > 8192) throw new CustomerAuthError(401, 'Open this page from your Shopify admin.')
  try { return await authenticateMerchant(bearer.slice(7), useRuntimeConfig().shopify) }
  catch (error) {
    if (error instanceof CustomerAuthError && error.statusCode === 401) setResponseHeader(event, 'X-Shopify-Retry-Invalid-Session-Request', '1')
    throw error
  }
}
