import { privateCustomerResponse } from '~~/server/utils/shopify/customer-session'
export default defineEventHandler((event) => {
  privateCustomerResponse(event)
  return sendRedirect(event, getQuery(event).locale === 'ja' ? '/ja/account/orders' : '/account/orders', 302)
})
