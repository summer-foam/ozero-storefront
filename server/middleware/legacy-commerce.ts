import { defineEventHandler, getRequestURL, sendRedirect, setResponseHeader } from 'h3'
import { legacyCommerceRedirect } from '~~/config/legacy-commerce'
import { rejectLegacyPayment } from '~~/server/utils/legacy-payment'

export default defineEventHandler(event => {
  const url = getRequestURL(event)
  const path = url.pathname.replace(/\/+$/, '')
  if (/^\/(?:ja\/)?orders(?:\/|$)/.test(path)) {
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
    setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  }
  if (['/api/checkout/create', '/api/payment/express', '/api/payment/status'].includes(path.toLowerCase())) return rejectLegacyPayment(event)
  const target = legacyCommerceRedirect(path + url.search)
  if (target) return sendRedirect(event, target, 302)
})
