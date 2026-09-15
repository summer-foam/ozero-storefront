import { defineEventHandler, getQuery, sendRedirect } from 'h3'
import { safeReturnPath, customerLocalePath, customerReturnLocale } from '~~/server/utils/shopify/customer-auth'
import { privateCustomerResponse } from '~~/server/utils/shopify/customer-session'

export default defineEventHandler((event) => {
  privateCustomerResponse(event)
  const redirect = safeReturnPath(getQuery(event).redirect)
  const loginPath = customerLocalePath('/login', customerReturnLocale(redirect))
  return sendRedirect(event, `${loginPath}?redirect=${encodeURIComponent(redirect)}`)
})
