import { defineEventHandler } from 'h3'
import { requireCustomerSession, privateCustomerResponse, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { orderRuntime } from '~~/server/utils/account-orders/runtime'
import { publicOrderRequest } from '~~/server/utils/account-orders/ledger'

export default defineEventHandler(async event => {
  privateCustomerResponse(event)
  try {
    const session = await requireCustomerSession(event)
    return (await orderRuntime(session).ledger.list(session.user.id)).map(publicOrderRequest)
  } catch (error) { return customerRouteError(error) }
})
