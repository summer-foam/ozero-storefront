import { ShopifyAdminRequestRejected, type ShopifyAdminClient } from '../shopify/admin'
import { mapTrackingFulfillment, type ShopifyTrackingFulfillment } from '~~/services/adapters/shopify-tracking-sync.adapter'
import { TrackingWriteRejected, type TrackingGateway } from './contracts'

export const TRACKING_FULFILLMENT = `query TrackingFulfillment($id: ID!) {
  fulfillment(id: $id) {
    id createdAt status displayStatus trackingInfo { number company }
    order { cancelledAt shippingAddress { zip countryCodeV2 phone } }
    events(first: 1, reverse: true, sortKey: HAPPENED_AT) { nodes { status happenedAt } }
  }
}`
export const TRACKING_EVENTS = `query TrackingEvents($id: ID!, $after: String) {
  fulfillment(id: $id) { events(first: 100, after: $after, reverse: true) { nodes { message } pageInfo { hasNextPage endCursor } } }
}`
export const TRACKING_DISCOVERY = `query TrackingDiscovery($query: String!, $after: String) {
  orders(first: 50, after: $after, sortKey: UPDATED_AT, query: $query) {
    nodes { fulfillmentsCount { count precision } fulfillments(first: 250) { id } }
    pageInfo { hasNextPage endCursor }
  }
}`
export const TRACKING_WRITE = `mutation TrackingEvent($fulfillmentEvent: FulfillmentEventInput!) {
  fulfillmentEventCreate(fulfillmentEvent: $fulfillmentEvent) { fulfillmentEvent { id } userErrors { field message } }
}`
interface PageInfo { hasNextPage: boolean; endCursor: string | null }
function nextCursor(page: PageInfo, previous: string | null): string | null {
  if (!page || typeof page.hasNextPage !== 'boolean' || (page.hasNextPage && (!page.endCursor || page.endCursor === previous))) throw new Error('Invalid Shopify pagination')
  return page.hasNextPage ? page.endCursor : null
}
export function createTrackingGateway(client: ShopifyAdminClient): TrackingGateway {
  return {
    async fulfillment(id) {
      const result = await client.request<{ fulfillment: ShopifyTrackingFulfillment | null }>(TRACKING_FULFILLMENT, { id })
      return result.fulfillment ? mapTrackingFulfillment(result.fulfillment) : null
    },
    async hasEvent(id, message) {
      let after: string | null = null
      for (let page = 0; page < 100; page++) {
        const result: { fulfillment: { events: { nodes: { message: string | null }[]; pageInfo: PageInfo } } | null } = await client.request(TRACKING_EVENTS, { id, after })
        if (!result.fulfillment) throw new Error('Fulfillment unavailable during reconciliation')
        const events = result.fulfillment.events
        if (events.nodes.some(event => event.message === message)) return true
        after = nextCursor(events.pageInfo, after)
        if (!after) return false
      }
      throw new Error('Event history exceeds safe reconciliation bound')
    },
    async writeEvent(id, event) {
      const result = await client.request<{ fulfillmentEventCreate: { fulfillmentEvent: { id: string } | null; userErrors: unknown[] } }>(TRACKING_WRITE, { fulfillmentEvent: { fulfillmentId: id, ...event } }).catch(error => { if (error instanceof ShopifyAdminRequestRejected) throw new TrackingWriteRejected('Shopify rejected the shipment event'); throw error })
      const reply = result.fulfillmentEventCreate
      if (reply?.userErrors?.length) throw new TrackingWriteRejected('Shopify rejected the shipment event')
      if (!reply?.fulfillmentEvent?.id || !Array.isArray(reply.userErrors)) throw new Error('Missing shipment event receipt')
    },
    async discover(since, after) {
      if (!Number.isFinite(Date.parse(since))) throw new Error('Invalid discovery window')
      const result = await client.request<{ orders: { nodes: { fulfillmentsCount: { count: number; precision: string } | null; fulfillments: { id: string }[] }[]; pageInfo: PageInfo } }>(TRACKING_DISCOVERY, { query: `updated_at:>='${new Date(since).toISOString()}'`, after })
      const orders = result.orders.nodes
      if (orders.some(order => !order.fulfillmentsCount || order.fulfillmentsCount.precision !== 'EXACT' || order.fulfillmentsCount.count !== order.fulfillments.length)) throw new Error('Incomplete fulfillment discovery')
      return { ids: orders.flatMap(order => order.fulfillments.map(item => item.id)), cursor: nextCursor(result.orders.pageInfo, after) }
    },
  }
}
