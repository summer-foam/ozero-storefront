import { defineEventHandler, readBody } from 'h3'
import { assertCustomerOrigin, customerRouteError, privateCustomerResponse, requireWishlistSession } from '~~/server/utils/shopify/customer-session'
import { accountEmailService } from '~~/server/utils/account-email/runtime'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    assertCustomerOrigin(event)
    const session = await requireWishlistSession(event)
    return await accountEmailService().start(session, await readBody(event))
  } catch (error) { customerRouteError(error) }
})
