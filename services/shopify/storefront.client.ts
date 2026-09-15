import { buildStorefrontApiUrl } from '~~/config/shopify-runtime'

export interface ShopifyGraphqlErrorEntry {
  message: string
  path?: Array<string | number>
  extensions?: Record<string, unknown>
}

export class ShopifyGraphqlError extends Error {
  readonly errors: ShopifyGraphqlErrorEntry[]

  constructor(errors: ShopifyGraphqlErrorEntry[]) {
    super(errors.map(error => error.message).join('; ') || 'Shopify GraphQL request failed')
    this.name = 'ShopifyGraphqlError'
    this.errors = errors
  }
}

export class ShopifyConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ShopifyConfigurationError'
  }
}

interface ShopifyGraphqlPayload<T> {
  data?: T
  errors?: ShopifyGraphqlErrorEntry[]
  extensions?: { context?: { country?: string; language?: string } }
}

interface ShopifyFetchOptions {
  method: 'POST'
  headers: Record<string, string>
  body: {
    query: string
    variables: Record<string, unknown>
  }
}

type ShopifyFetcher = (url: string, options: ShopifyFetchOptions) => Promise<unknown>

export interface StorefrontGraphqlClient {
  query<T>(query: string, variables?: Record<string, unknown>): Promise<T>
}

function assertGraphqlPayload<T>(payload: unknown, variables: Record<string, unknown>): T {
  if (!payload || typeof payload !== 'object') {
    throw new ShopifyGraphqlError([{ message: 'Shopify returned an invalid GraphQL response' }])
  }

  const response = payload as ShopifyGraphqlPayload<T>
  if (Array.isArray(response.errors) && response.errors.length > 0) {
    throw new ShopifyGraphqlError(response.errors)
  }

  if (!Object.prototype.hasOwnProperty.call(response, 'data')) {
    throw new ShopifyGraphqlError([{ message: 'Shopify returned no GraphQL data' }])
  }
  const applied = response.extensions?.context
  if (applied && (['country', 'language'] as const).some(key =>
    typeof variables[key] === 'string' && applied[key] !== undefined && applied[key] !== variables[key],
  )) {
    throw new ShopifyGraphqlError([{ message: 'Shopify applied an unexpected storefront context', extensions: { code: 'STOREFRONT_CONTEXT_MISMATCH' } }])
  }

  return response.data as T
}

async function defaultShopifyFetcher(url: string, options: ShopifyFetchOptions): Promise<unknown> {
  const response = await globalThis.fetch(url, {
    method: options.method,
    headers: options.headers,
    body: JSON.stringify(options.body),
  })
  const payload = await response.json()
  if (!response.ok) {
    throw new ShopifyGraphqlError([{
      message: `Shopify Storefront API returned HTTP ${response.status}`,
    }])
  }
  return payload
}

export interface StorefrontGraphqlClientOptions {
  endpoint: string
  token: string
  fetcher?: ShopifyFetcher
  buyerIp?: string
}

export function createStorefrontGraphqlClient(options: StorefrontGraphqlClientOptions): StorefrontGraphqlClient {
  if (!options.endpoint.trim()) {
    throw new ShopifyConfigurationError('Shopify Storefront API endpoint is not configured')
  }
  if (!options.token.trim()) {
    throw new ShopifyConfigurationError('Shopify Storefront API token is not configured')
  }

  const fetcher = options.fetcher ?? defaultShopifyFetcher

  return {
    async query<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
      const payload = await fetcher(options.endpoint, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'Shopify-Storefront-Private-Token': options.token,
          ...(options.buyerIp ? { 'Shopify-Storefront-Buyer-IP': options.buyerIp } : {}),
        },
        body: { query, variables },
      })

      return assertGraphqlPayload<T>(payload, variables)
    },
  }
}

export function createConfiguredStorefrontGraphqlClient(config: {
  storeDomain: string
  storefrontApiVersion: string
  storefrontPrivateToken: string
}, fetcher?: ShopifyFetcher, buyerIp?: string) {
  return createStorefrontGraphqlClient({
    endpoint: buildStorefrontApiUrl(config),
    token: config.storefrontPrivateToken,
    fetcher,
    buyerIp,
  })
}
