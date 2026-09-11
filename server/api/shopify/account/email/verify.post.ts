import { defineEventHandler, readBody } from 'h3'
import { assertCustomerOrigin, customerRouteError, privateCustomerResponse, requireWishlistSession, clearCustomerCookie, CUSTOMER_COOKIE } from '~~/server/utils/shopify/customer-session'
import { accountEmailService } from '~~/server/utils/account-email/runtime'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    assertCustomerOrigin(event)
    const session = await requireWishlistSession(event)
    const result = await accountEmailService().verify(session, await readBody(event))
    clearCustomerCookie(event, CUSTOMER_COOKIE)
    return result
  } catch (error) { customerRouteError(error) }
})
