import { defineEventHandler, readRawBody, getRouterParam } from 'h3'
import { requireWishlistSession, privateCustomerResponse, customerRouteError, customerConfig, assertCustomerOrigin } from '~~/server/utils/shopify/customer-session'
import { createShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { createCustomerAccountService, requestCustomerAccount } from '~~/services/shopify/customer-account'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    assertCustomerOrigin(event)
    const session = await requireWishlistSession(event)
    const raw = await readRawBody(event)
    if (!raw || raw.length > 12000) throw new CustomerAuthError(400, 'Invalid account request.')
    let input: unknown
    try { input = JSON.parse(raw) } catch { throw new CustomerAuthError(400, 'Invalid account request.') }
    const service = createCustomerAccountService(requestCustomerAccount, createShopifyAdminClient(customerConfig()))
    return await service.saveAddress(session, input, getRouterParam(event, 'id'))
  } catch (error) { customerRouteError(error) }
})

