import { defineEventHandler, getCookie, getRequestURL, sendRedirect } from 'h3'
import { customerLocale, customerLocalePath } from '~~/server/utils/shopify/customer-auth'
import { clearCustomerCookie, LOGOUT_LOCALE_COOKIE, privateCustomerResponse } from '~~/server/utils/shopify/customer-session'

export default defineEventHandler(event => {
  const url = getRequestURL(event)
  if (event.method !== 'GET' || url.pathname !== '/login' || url.searchParams.get('logged_out') !== '1') return

  privateCustomerResponse(event)
  const locale = customerLocale(getCookie(event, LOGOUT_LOCALE_COOKIE))
  clearCustomerCookie(event, LOGOUT_LOCALE_COOKIE)
  return sendRedirect(event, locale === 'en' ? '/' : customerLocalePath('', locale), 303)
})
