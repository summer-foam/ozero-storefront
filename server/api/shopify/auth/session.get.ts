import { privateCustomerResponse, getCustomerSession, customerRouteError } from '~~/server/utils/shopify/customer-session'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    const session = await getCustomerSession(event)
    return { user: session?.user ?? null, sessionKey: session?.sessionKey ?? null }
  }
  catch (error) { customerRouteError(error) }
})
