import { normalizeShopifyDomain } from '~~/config/shopify-runtime'

export interface ShopifyAdminConfig {
  storeDomain: string
  adminApiToken?: string
  adminApiVersion?: string
  adminClientId?: string
  adminClientSecret?: string
}

export class NewsletterConfigurationError extends Error {
  constructor() {
    super('Shopify newsletter is not configured')
    this.name = 'NewsletterConfigurationError'
  }
}

export class NewsletterServiceError extends Error {
  constructor(public readonly reason: 'authentication' | 'access_denied' | 'throttled' | 'graphql' | 'transport' | 'invalid_response' = 'transport') {
    super('Shopify newsletter is temporarily unavailable')
    this.name = 'NewsletterServiceError'
  }
}

/** Shopify explicitly rejected the request before execution, or authentication failed before submission. */
export class ShopifyAdminRequestRejected extends NewsletterServiceError {}

export interface ShopifyAdminClient {
  request<T>(query: string, variables?: Record<string, unknown>): Promise<T>
}

export function createShopifyAdminClient(
  config: ShopifyAdminConfig,
  fetcher: typeof $fetch = $fetch,
  now: () => number = Date.now,
): ShopifyAdminClient {
  const domain = normalizeShopifyDomain(config.storeDomain)
  const version = config.adminApiVersion || '2026-07'
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(domain)
    || !/^20\d{2}-(01|04|07|10)$/.test(version)
    || (!config.adminApiToken && !(config.adminClientId && config.adminClientSecret))) {
    throw new NewsletterConfigurationError()
  }
  let token = ''
  let expiresAt = 0
  let pendingToken: Promise<string> | undefined

  async function accessToken(): Promise<string> {
    if (config.adminApiToken) return config.adminApiToken
    if (token && now() < expiresAt) return token
    if (!pendingToken) {
      pendingToken = (async () => {
        const response = await fetcher<{ access_token: string; expires_in: number }>(
          `https://${domain}/admin/oauth/access_token`,
          {
            method: 'POST', retry: 0, timeout: 10_000,
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'client_credentials', client_id: config.adminClientId!, client_secret: config.adminClientSecret! }).toString(),
          },
        )
        if (!response.access_token || !Number.isFinite(response.expires_in) || response.expires_in <= 0) {
          throw new NewsletterServiceError('invalid_response')
        }
        token = response.access_token
        expiresAt = now() + Math.max(0, response.expires_in - 60) * 1000
        return token
      })().finally(() => { pendingToken = undefined })
    }
    return pendingToken
  }

  return {
    async request<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
      let submitted = false
      try {
        const requestToken = await accessToken()
        submitted = true
        const response = await fetcher<{ data?: T; errors?: unknown[] }>(
          `https://${domain}/admin/api/${version}/graphql.json`,
          {
            method: 'POST', retry: 0, timeout: 10_000,
            headers: { 'X-Shopify-Access-Token': requestToken },
            body: { query, variables },
          },
        )
        if (!response.data && response.errors?.length && response.errors.every(error => ['THROTTLED', 'ACCESS_DENIED'].includes(String((error as { extensions?: { code?: string } }).extensions?.code)))) {
          const denied = response.errors.some(error => (error as { extensions?: { code?: string } }).extensions?.code === 'ACCESS_DENIED')
          throw new ShopifyAdminRequestRejected(denied ? 'access_denied' : 'throttled')
        }
        if (response.errors?.length || !response.data) throw new NewsletterServiceError(response.errors?.length ? 'graphql' : 'invalid_response')
        return response.data
      } catch (error) {
        const status = (error as { statusCode?: number; status?: number }).statusCode ?? (error as { status?: number }).status
        if (error instanceof ShopifyAdminRequestRejected) throw error
        if (!submitted || [401, 403, 429].includes(Number(status))) throw new ShopifyAdminRequestRejected(!submitted || Number(status) === 401 ? 'authentication' : Number(status) === 429 ? 'throttled' : 'access_denied')
        if (error instanceof NewsletterServiceError) throw error
        // Never propagate fetch errors: they can contain headers, email, and tokens.
        throw new NewsletterServiceError()
      }
    },
  }
}
