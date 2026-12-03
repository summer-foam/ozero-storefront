import type { Ga4Event } from '../../types/analytics'
import { BLOG_EVENTS, ECOMMERCE_EVENTS } from '../adapters/ga4.adapter'

const ALLOWED = new Set([
  'page_view', 'search', ...ECOMMERCE_EVENTS, ...BLOG_EVENTS,
  'newsletter_popup_view', 'newsletter_popup_close', 'newsletter_popup_submit',
  'newsletter_popup_success', 'newsletter_popup_error', 'newsletter_coupon_copy',
])

export function createGtmSink(push: (value: Record<string, unknown>) => void) {
  return {
    send(event: Ga4Event) {
      if (!ALLOWED.has(event.name)) return
      push({ ecommerce: null, ozero_params: null })
      const { items, value, currency, ...rest } = event.params
      push({
        event: `ozero_${event.name}`,
        ...(ECOMMERCE_EVENTS.has(event.name) && Array.isArray(items) ? { ecommerce: { items, value, currency } } : {}),
        ozero_params: rest,
      })
    },
  }
}
