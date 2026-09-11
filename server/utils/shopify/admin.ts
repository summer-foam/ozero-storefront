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
  constructor() {
    super('Shopify newsletter is temporarily unavailable')
    this.name = 'NewsletterServiceError'
  }
}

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
          throw new NewsletterServiceError()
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
      try {
        const response = await fetcher<{ data?: T; errors?: unknown[] }>(
          `https://${domain}/admin/api/${version}/graphql.json`,
          {
            method: 'POST', retry: 0, timeout: 10_000,
            headers: { 'X-Shopify-Access-Token': await accessToken() },
            body: { query, variables },
          },
        )
        if (response.errors?.length || !response.data) throw new NewsletterServiceError()
        return response.data
      } catch {
        // Never propagate fetch errors: they can contain headers, email, and tokens.
        throw new NewsletterServiceError()
      }
    },
  }
}
