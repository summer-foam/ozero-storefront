import { defineEventHandler, getCookie, getQuery } from 'h3'
import { createCustomerClient, type CustomerServerSession } from '~~/services/shopify/customer'
import { customerLocale, customerLocalePath } from '~~/server/utils/shopify/customer-auth'
import { customerConfig, customerStorage, privateCustomerResponse, assertCustomerOrigin, clearCustomerCookie, setCustomerCookie, CUSTOMER_COOKIE, TRANSACTION_COOKIE, LOGOUT_LOCALE_COOKIE, withCustomerLock, customerRouteError } from '~~/server/utils/shopify/customer-session'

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
    const locale = customerLocale(getQuery(event).locale)
    const destination = `${config.siteOrigin}${locale === 'en' ? '/' : customerLocalePath('', locale)}`
    clearCustomerCookie(event, LOGOUT_LOCALE_COOKIE)
    if (session) {
      try {
        const endpoints = await createCustomerClient(config).discovery()
        const url = new URL(endpoints.end_session_endpoint)
        url.searchParams.set('id_token_hint', session.idToken)
        // Keep the exact Shopify-registered URI; restore locale on its return.
        url.searchParams.set('post_logout_redirect_uri', `${config.siteOrigin}/login?logged_out=1`)
        setCustomerCookie(event, LOGOUT_LOCALE_COOKIE, locale, 300)
        return { url: url.toString() }
      } catch { /* The local session has already been revoked. */ }
    }
    return { url: destination }
  } catch (error) { customerRouteError(error) }
})
