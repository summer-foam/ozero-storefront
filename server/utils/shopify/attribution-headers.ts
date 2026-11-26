import { getHeader, type H3Event } from 'h3'

const TOKEN_PATTERN = /^[A-Za-z0-9._-]{8,128}$/

function validToken(value: string | undefined): string {
  const trimmed = String(value ?? '').trim()
  return TOKEN_PATTERN.test(trimmed) ? trimmed : ''
}

/**
 * Safely forward Shopify attribution token headers from browser storefront requests
 * to the Shopify Storefront API so headless carts and hosted checkouts link to the
 * same Shopify Analytics user/session.
 */
export function extractShopifyAttributionHeaders(event: H3Event): Record<string, string> {
  const uniqueToken = validToken(getHeader(event, 'x-shopify-uniquetoken'))
  const visitToken = validToken(getHeader(event, 'x-shopify-visittoken'))
  const headers: Record<string, string> = {}
  if (uniqueToken) headers['X-Shopify-UniqueToken'] = uniqueToken
  if (visitToken) headers['X-Shopify-VisitToken'] = visitToken
  return headers
}
