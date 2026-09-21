import { defineEventHandler } from 'h3'
import { assertCustomerOrigin, customerRouteError, privateCustomerResponse, requireWishlistSession } from '~~/server/utils/shopify/customer-session'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'

// Kept as an explicit tombstone for old tabs; never read OTPs or perform a mutation.
export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    assertCustomerOrigin(event)
    await requireWishlistSession(event)
    throw new CustomerAuthError(410, 'Email changes have moved to your secure account profile. Reload account settings to continue.')
  } catch (error) { customerRouteError(error) }
})
