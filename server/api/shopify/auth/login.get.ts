import { safeReturnPath } from '~~/server/utils/shopify/customer-auth'
import { privateCustomerResponse } from '~~/server/utils/shopify/customer-session'

export default defineEventHandler((event) => {
  privateCustomerResponse(event)
  const redirect = safeReturnPath(getQuery(event).redirect)
  const loginPath = redirect.startsWith('/ja/') ? '/ja/login' : '/login'
  return sendRedirect(event, `${loginPath}?redirect=${encodeURIComponent(redirect)}`)
})
