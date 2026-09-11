import { defineEventHandler } from 'h3'
import { requireWishlistSession, privateCustomerResponse, customerRouteError, customerConfig } from '~~/server/utils/shopify/customer-session'
import { createShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { createCustomerAccountService, requestCustomerAccount } from '~~/services/shopify/customer-account'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    const session = await requireWishlistSession(event)
    const service = createCustomerAccountService(requestCustomerAccount, createShopifyAdminClient(customerConfig()))
    return await service.getAddresses(session)
  } catch (error) { customerRouteError(error) }
})

