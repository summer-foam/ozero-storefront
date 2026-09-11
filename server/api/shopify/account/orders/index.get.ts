import { defineEventHandler, getQuery } from 'h3'
import { requireBoundCustomerSession, privateCustomerResponse, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { listCustomerOrders } from '~~/services/shopify/customer-orders'

export default defineEventHandler(async event => {
  privateCustomerResponse(event)
  try {
    const session = await requireBoundCustomerSession(event)
    const after = getQuery(event).after
    return await listCustomerOrders(session.accessToken, typeof after === 'string' ? after : undefined)
  } catch (error) { return customerRouteError(error) }
})
