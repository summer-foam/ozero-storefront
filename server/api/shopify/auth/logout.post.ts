import { defineEventHandler, getCookie, getQuery, sendRedirect } from 'h3'
import { createCustomerClient, type CustomerServerSession } from '~~/services/shopify/customer'
import { customerLocalePath } from '~~/server/utils/shopify/customer-auth'
import { customerConfig, customerStorage, privateCustomerResponse, assertCustomerOrigin, clearCustomerCookie, CUSTOMER_COOKIE, TRANSACTION_COOKIE, withCustomerLock, customerRouteError } from '~~/server/utils/shopify/customer-session'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    assertCustomerOrigin(event)
    const storage = customerStorage()
    const id = getCookie(event, CUSTOMER_COOKIE) || ''
    const session = await withCustomerLock(id, async () => {
      const value = await storage.read<CustomerServerSession>(id)
      await storage.remove(id)
      return value
    })
    await storage.remove(getCookie(event, TRANSACTION_COOKIE))
    clearCustomerCookie(event, CUSTOMER_COOKIE)
    clearCustomerCookie(event, TRANSACTION_COOKIE)
    const config = customerConfig()
    const destination = `${config.siteOrigin}${customerLocalePath('/login', getQuery(event).locale)}?logged_out=1`
    if (session) {
      try {
        const endpoints = await createCustomerClient(config).discovery()
        const url = new URL(endpoints.end_session_endpoint)
        url.searchParams.set('id_token_hint', session.idToken)
        url.searchParams.set('post_logout_redirect_uri', destination)
        return sendRedirect(event, url.toString(), 303)
      } catch { /* The local session has already been revoked. */ }
    }
    return sendRedirect(event, destination, 303)
  } catch (error) { customerRouteError(error) }
})
