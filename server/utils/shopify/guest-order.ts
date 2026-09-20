import { shipmentQueryContext, type ShipmentQueryContext } from '../seventeen-track/context'
import type { GuestOrder, GuestOrderLookupInput } from '~~/types/guest-order'
import { mapShopifyGuestOrder, type ShopifyGuestOrder, type ShopifyGuestOrderIdentity } from '~~/services/adapters/shopify-guest-order.adapter'
import type { ShopifyAdminClient } from './admin'

export class GuestOrderError extends Error {
  constructor(readonly statusCode: number) { super('Guest order lookup unavailable') }
}
export const GUEST_ORDER_WINDOW_MS = 60 * 24 * 60 * 60 * 1000
const nameKey = (value: string) => value.trim().replace(/^#/, '').toLowerCase()
const quote = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
// Intentionally reject control characters in untrusted guest-order credentials.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/

export function parseGuestOrderInput(value: unknown): GuestOrderLookupInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new GuestOrderError(400)
  const raw = value as Record<string, unknown>
  if (typeof raw.orderNumber !== 'string' || typeof raw.email !== 'string') throw new GuestOrderError(400)
  const orderNumber = raw.orderNumber.trim()
  const email = raw.email.trim().toLowerCase()
  if (raw.orderId !== undefined && (typeof raw.orderId !== 'string' || !/^gid:\/\/shopify\/Order\/\d{1,20}$/.test(raw.orderId))) throw new GuestOrderError(400)
  if ((!raw.orderId && !nameKey(orderNumber)) || orderNumber.length > 64 || CONTROL_CHARACTERS.test(orderNumber)
    || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || CONTROL_CHARACTERS.test(email)
    || (raw.captchaToken !== undefined && (typeof raw.captchaToken !== 'string' || raw.captchaToken.length > 2048))) throw new GuestOrderError(400)
  return { orderNumber, email, ...(typeof raw.orderId === 'string' ? { orderId: raw.orderId } : {}), ...(typeof raw.captchaToken === 'string' ? { captchaToken: raw.captchaToken } : {}) }
}

export const GUEST_ORDER_IDENTITY = `query GuestOrderIdentity($id: ID!) {
  order(id: $id) { id name email createdAt }
}`

export const GUEST_ORDER_SEARCH = `query GuestOrderSearch($query: String!) {
  orders(first: 10, query: $query) {
    nodes { id name email createdAt }
    pageInfo { hasNextPage }
  }
}`
export const GUEST_ORDER_DETAIL = `query GuestOrderDetail($id: ID!, $after: String) {
  order(id: $id) {
    id name email createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus presentmentCurrencyCode taxesIncluded
    currentSubtotalPriceSet { presentmentMoney { amount currencyCode } }
    currentTotalDiscountsSet { presentmentMoney { amount currencyCode } }
    currentShippingPriceSet { presentmentMoney { amount currencyCode } }
    currentTotalTaxSet { presentmentMoney { amount currencyCode } }
    currentTotalPriceSet { presentmentMoney { amount currencyCode } }
    lineItems(first: 100, after: $after) {
      nodes { id title variantTitle quantity currentQuantity image { url } originalUnitPriceSet { presentmentMoney { amount currencyCode } } }
      pageInfo { hasNextPage endCursor }
    }
    fulfillmentsCount { count precision }
    fulfillments(first: 100) { id status displayStatus createdAt estimatedDeliveryAt trackingInfo { company number url } }
  }
}`

const GUEST_ORDER_TRACKING_DETAIL = GUEST_ORDER_DETAIL.replace('id name email createdAt cancelledAt', 'shippingAddress { zip countryCodeV2 phone } id name email createdAt cancelledAt')

function matches(order: ShopifyGuestOrderIdentity | null, input: GuestOrderLookupInput, now: number): order is ShopifyGuestOrderIdentity {
  if (!order || typeof order.name !== 'string' || typeof order.email !== 'string') return false
  const created = Date.parse(order.createdAt)
  return /^gid:\/\/shopify\/Order\/\d+$/.test(order.id) && (input.orderId ? order.id === input.orderId : nameKey(order.name) === nameKey(input.orderNumber))
    && order.email.trim().toLowerCase() === input.email && created >= now - GUEST_ORDER_WINDOW_MS && created <= now
}

export async function lookupGuestOrder(value: unknown, admin: ShopifyAdminClient, now = Date.now(), enrich?: (order: GuestOrder, context: ShipmentQueryContext) => Promise<void>) {
  const input = parseGuestOrderInput(value)
  let id: string
  if (input.orderId) {
    const result = await admin.request<{ order: ShopifyGuestOrderIdentity | null }>(GUEST_ORDER_IDENTITY, { id: input.orderId })
    if (!matches(result.order, input, now)) throw new GuestOrderError(404)
    id = result.order.id
  } else {
    const query = `name:${quote(input.orderNumber.replace(/^#/, ''))} AND email:${quote(input.email)} AND created_at:>=${quote(new Date(now - GUEST_ORDER_WINDOW_MS).toISOString())}`
    const search = await admin.request<{ orders: { nodes: ShopifyGuestOrderIdentity[]; pageInfo: { hasNextPage: boolean } } }>(GUEST_ORDER_SEARCH, { query })
    const candidates = search.orders.nodes.filter(order => matches(order, input, now))
    if (search.orders.pageInfo.hasNextPage || candidates.length !== 1) throw new GuestOrderError(404)
    id = candidates[0]!.id
  }
  const lines: ShopifyGuestOrder['lineItems']['nodes'] = []
  const cursors = new Set<string>()
  let after: string | null = null
  for (let page = 0; page < 10; page++) {
    const result: { order: (ShopifyGuestOrder & { shippingAddress?: { zip: string | null; countryCodeV2: string | null; phone: string | null } | null }) | null } = await admin.request(enrich ? GUEST_ORDER_TRACKING_DETAIL : GUEST_ORDER_DETAIL, { id, after })
    const order = result.order
    if (!order || !matches(order, input, now) || order.id !== id) throw new GuestOrderError(404)
    if (!order.fulfillmentsCount || order.fulfillmentsCount.precision !== 'EXACT' || order.fulfillmentsCount.count !== order.fulfillments.length) throw new GuestOrderError(502)
    lines.push(...order.lineItems.nodes)
    const info = order.lineItems.pageInfo
    if (!info.hasNextPage) {
      if (new Set(lines.map(line => line.id)).size !== lines.length) throw new GuestOrderError(502)
      const summary = mapShopifyGuestOrder({ ...order, lineItems: { nodes: lines, pageInfo: info } })
      if (enrich) await enrich(summary, shipmentQueryContext({ zip: order.shippingAddress?.zip, countryCode: order.shippingAddress?.countryCodeV2, phone: order.shippingAddress?.phone }))
      return summary
    }
    if (!info.endCursor || cursors.has(info.endCursor)) throw new GuestOrderError(502)
    cursors.add(info.endCursor)
    after = info.endCursor
  }
  throw new GuestOrderError(502)
}
