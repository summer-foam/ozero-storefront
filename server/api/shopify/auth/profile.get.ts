import { defineEventHandler, getQuery, sendRedirect } from 'h3'
import { customerConfig, customerRouteError, getCustomerSession, privateCustomerResponse } from '~~/server/utils/shopify/customer-session'
import { customerLocalePath } from '~~/server/utils/shopify/customer-auth'
import { getHostedCustomerProfileUrl } from '~~/server/utils/shopify/customer-profile-link'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    const locale = getQuery(event).locale
    if (!await getCustomerSession(event)) {
      return sendRedirect(event, customerLocalePath('/login', locale) + '?redirect=' + encodeURIComponent(customerLocalePath('/account/settings', locale)), 302)
    }
    return sendRedirect(event, await getHostedCustomerProfileUrl(customerConfig().storeDomain, locale), 302)
  } catch (error) { customerRouteError(error) }
})
