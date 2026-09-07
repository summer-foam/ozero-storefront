import type { EnabledStorefrontMarket } from '~~/config/storefront-markets'
import {
  DEFAULT_STOREFRONT_LOCALE,
  findEnabledStorefrontMarket,
} from '~~/config/storefront-markets'

export const TARBO_LOCALE_HEADER = 'x-ozero-locale'

export class TarboProxyInputError extends Error {}
export class TarboProxyConfigError extends Error {}

export function resolveTarboProxyMarket(
  localeHeader: string | null | undefined,
): EnabledStorefrontMarket {
  const locale = localeHeader?.trim() || DEFAULT_STOREFRONT_LOCALE
  const market = findEnabledStorefrontMarket(locale)
  if (!market) throw new TarboProxyInputError('Invalid storefront locale')
  return market
}

export function buildTarboProxyHeaders(
  incoming: HeadersInit | undefined,
  market: EnabledStorefrontMarket,
): Headers {
  const source = new Headers(incoming)
  const headers = new Headers()

  for (const name of ['accept', 'authorization', 'content-type']) {
    const value = source.get(name)
    if (value) headers.set(name, value)
  }
  if (!headers.has('accept')) headers.set('accept', 'application/json')
  headers.set('currency', market.currency)
  return headers
}

function fullyDecodePath(path: string): string {
  let decoded = path
  for (let index = 0; index < 4; index += 1) {
    let next: string
    try {
      next = decodeURIComponent(decoded)
    }
    catch {
      throw new TarboProxyInputError('Invalid proxy path encoding')
    }
    if (next === decoded) return decoded
    decoded = next
  }
  return decoded
}

function normalizeProxyPath(path: string): string {
  const decoded = fullyDecodePath(String(path ?? '')).replace(/^\/+/, '')
  const segments = decoded.split('/')
  const hasTraversal = segments.some(segment => segment === '.' || segment === '..')
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(decoded)

  if (!decoded || hasTraversal || hasScheme || decoded.includes('\\') || decoded.includes('\0')) {
    throw new TarboProxyInputError('Invalid proxy path')
  }
  return decoded
}

export function buildTarboProxyTarget(
  upstreamBase: string,
  path: string,
  search: string,
): string {
  let upstream: URL
  try {
    upstream = new URL(upstreamBase)
  }
  catch {
    throw new TarboProxyConfigError('Invalid upstream API base')
  }

  if (!['http:', 'https:'].includes(upstream.protocol) || upstream.username || upstream.password) {
    throw new TarboProxyConfigError('Invalid upstream API base')
  }

  const normalizedPath = normalizeProxyPath(path)
  const basePath = upstream.pathname.replace(/\/+$/, '')
  upstream.pathname = `${basePath}/${normalizedPath}`
  upstream.search = search.startsWith('?') ? search : ''
  upstream.hash = ''
  return upstream.toString()
}
