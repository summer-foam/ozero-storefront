import type { FulfillmentSnapshot } from '~~/server/utils/tracking-sync/contracts'
import { shipmentQueryContext } from '~~/server/utils/seventeen-track/context'

export interface ShopifyTrackingFulfillment {
  id: string; createdAt: string; status: string; displayStatus: string | null
  trackingInfo: { number: string | null; company: string | null }[]
  order: { cancelledAt: string | null; shippingAddress: { zip: string | null; countryCodeV2: string | null; phone: string | null } | null }
  events: { nodes: { status: string; happenedAt: string }[] }
}
export function mapTrackingFulfillment(raw: ShopifyTrackingFulfillment): FulfillmentSnapshot {
  if (!/^gid:\/\/shopify\/Fulfillment\/\d+$/.test(raw.id) || !Number.isFinite(Date.parse(raw.createdAt)) || !Array.isArray(raw.trackingInfo) || !raw.order || !Array.isArray(raw.events?.nodes)) throw new Error('Invalid fulfillment response')
  const address = raw.order.shippingAddress
  return {
    id: raw.id, createdAt: raw.createdAt, status: raw.status, displayStatus: raw.displayStatus, orderCancelled: !!raw.order.cancelledAt,
    tracking: raw.trackingInfo.map(row => ({ number: row.number?.trim() || '', company: row.company?.trim() || '' })),
    context: shipmentQueryContext(address ? { zip: address.zip, countryCode: address.countryCodeV2, phone: address.phone } : null),
    latestEvent: raw.events.nodes[0] || null,
  }
}
export function shopifyFulfillmentSignal(raw: Buffer): string {
  // Preserve Shopify's potentially larger-than-safe-integer REST identifiers.
  const value = JSON.parse(raw.toString('utf8').replace(/("id"\s*:\s*)(\d+)(?=\s*[,}])/g, '$1"$2"')) as Record<string, unknown>
  const id = typeof value.admin_graphql_api_id === 'string' ? value.admin_graphql_api_id : typeof value.id === 'string' && /^\d+$/.test(value.id) ? `gid://shopify/Fulfillment/${value.id}` : ''
  if (!/^gid:\/\/shopify\/Fulfillment\/\d+$/.test(id)) throw new Error('Invalid fulfillment notification')
  return id
}
