import { defineEventHandler, getQuery, sendRedirect } from 'h3'
import { privateCustomerResponse } from '~~/server/utils/shopify/customer-session'
import { customerLocalePath } from '~~/server/utils/shopify/customer-auth'
export default defineEventHandler((event) => {
  privateCustomerResponse(event)
  return sendRedirect(event, customerLocalePath('/account/orders', getQuery(event).locale), 302)
})
