import { shipmentQueryContext } from '~~/server/utils/seventeen-track/context'
import { enrichOrderShipments } from '~~/server/utils/seventeen-track/runtime'
import { defineEventHandler, getRouterParam } from 'h3'
import { requireBoundCustomerSession, privateCustomerResponse, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { readCustomerOrder } from '~~/services/shopify/customer-orders'
import { orderRuntime } from '~~/server/utils/account-orders/runtime'
import { publicOrderRequest } from '~~/server/utils/account-orders/ledger'
import { automaticCancellation } from '~~/server/utils/account-orders/eligibility'
import { useRuntimeConfig } from 'nitropack/runtime'
import { createShopifyAdminClient } from '~~/server/utils/shopify/admin'

export default defineEventHandler(async event => {
  privateCustomerResponse(event)
  try {
    const session = await requireBoundCustomerSession(event)
    const order = await readCustomerOrder(session.accessToken, session.user.id, getRouterParam(event, 'id', { decode: true }) || '')
    const { ledger, service, config } = orderRuntime(session)
    // Historical customer reads remain usable when the Admin API cannot access an old order.
    try { await service.reconcileOrder(order.id) } catch { /* Display durable pending state without inventing success. */ }
    try {
      const state = await service.owned(createShopifyAdminClient(config), session.user.id, order.id)
      if (automaticCancellation(state, useRuntimeConfig().accountOrdersManualFulfillmentVerified === true)) order.actions.cancel = { eligible: true, mode: 'automatic', reason: 'This unpaid order can be cancelled before warehouse acceptance.' }
    } catch { /* Unknown Admin eligibility stays review-only; Customer API history remains available. */ }
    order.requests = (await ledger.list(session.user.id, order.id)).map(publicOrderRequest)
    for (const parcel of order.fulfillments) parcel.receivedAt = order.requests.find(item => item.action === 'confirm_receipt' && item.status === 'completed' && item.payload.fulfillmentId === parcel.id)?.createdAt || null
    await enrichOrderShipments(order.fulfillments, useRuntimeConfig(event).seventeenTrack, undefined, shipmentQueryContext(order.shippingAddress))
    return order
  } catch (error) { return customerRouteError(error) }
})
