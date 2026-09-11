import { defineEventHandler, getRouterParam, readBody } from 'h3'
import { requireWishlistSession, assertCustomerOrigin, privateCustomerResponse, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { orderRuntime } from '~~/server/utils/account-orders/runtime'
import { publicOrderRequest } from '~~/server/utils/account-orders/ledger'

export default defineEventHandler(async event => {
  privateCustomerResponse(event)
  try {
    assertCustomerOrigin(event)
    const session = await requireWishlistSession(event)
    const { service } = orderRuntime(session)
    return publicOrderRequest(await service.submit(session.user.id, getRouterParam(event, 'id', { decode: true }) || '', await readBody(event)))
  } catch (error) { return customerRouteError(error) }
})
