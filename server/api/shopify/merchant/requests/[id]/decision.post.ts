import { defineEventHandler, getRouterParam, readBody } from 'h3'
import { requireMerchantClient } from '~~/server/utils/shopify/merchant-auth'
import { privateCustomerResponse, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { orderRuntime } from '~~/server/utils/account-orders/runtime'
import { publicOrderRequest } from '~~/server/utils/account-orders/ledger'

export default defineEventHandler(async event => {
  privateCustomerResponse(event)
  try {
    const client = await requireMerchantClient(event)
    return publicOrderRequest(await orderRuntime(undefined, client).service.decide(getRouterParam(event, 'id') || '', await readBody(event), client))
  } catch (error) { return customerRouteError(error) }
})
