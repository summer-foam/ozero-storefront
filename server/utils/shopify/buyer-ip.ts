import { isIP } from 'node:net'
import { getHeader, getRequestIP, type H3Event } from 'h3'
import { ShopifyConfigurationError } from '~~/services/shopify/storefront.client'

/** Only trust a proxy header when deployment explicitly owns/overwrites it. */
export function shopifyBuyerIp(event: H3Event, trustedHeader = ''): string {
  const value = trustedHeader ? getHeader(event, trustedHeader) : getRequestIP(event, { xForwardedFor: false })
  if (!value || !isIP(value)) throw new ShopifyConfigurationError('A valid buyer IP is required for checkout.')
  return value.startsWith('::ffff:') && isIP(value.slice(7)) === 4 ? value.slice(7) : value
}
