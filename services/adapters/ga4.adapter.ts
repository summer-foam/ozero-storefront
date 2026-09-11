import type { AnalyticsContext, AnalyticsEvent, AnalyticsItem, Ga4Event } from '../../types/analytics'
import { safeAnalyticsText, sanitizePage, sanitizeSearchTerm } from '../analytics/privacy'

export const ECOMMERCE_EVENTS = new Set(['view_item_list', 'select_item', 'view_item', 'add_to_cart', 'remove_from_cart', 'view_cart', 'checkout_redirect'])
const NEWSLETTER_EVENTS = new Set(['newsletter_popup_view', 'newsletter_popup_close', 'newsletter_popup_submit', 'newsletter_popup_success', 'newsletter_popup_error', 'newsletter_coupon_copy'])

/** Canonical storefront product identity. Checkout matching still requires a real app sample. */
export function toGa4ItemId(item: AnalyticsItem): string | null {
  return /^gid:\/\/shopify\/Product\/(\d+)$/.exec(item.productId)?.[1] ?? null
}

function mapItem(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const item = value as AnalyticsItem
  const id = typeof item.productId === 'string' ? toGa4ItemId(item) : null
  const name = safeAnalyticsText(item.name, 150)
  if (!id || !name || !Number.isFinite(item.price) || item.price < 0 || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) return null
  const variant = typeof item.variantId === 'string' ? /^gid:\/\/shopify\/ProductVariant\/(\d+)$/.exec(item.variantId)?.[1] : undefined
  return {
    item_id: id, item_name: name, item_brand: 'OZERO', price: item.price, quantity: item.quantity,
    ...(variant ? { item_variant: variant } : {}),
    ...(safeAnalyticsText(item.listId) ? { item_list_id: item.listId } : {}),
    ...(safeAnalyticsText(item.listName) ? { item_list_name: item.listName } : {}),
    ...(Number.isInteger(item.index) && item.index! >= 0 ? { index: item.index } : {}),
  }
}

export function toGa4Event(event: AnalyticsEvent, context: AnalyticsContext): Ga4Event | null {
  const page = sanitizePage({ url: context.pageLocation, title: context.pageTitle, referrer: context.pageReferrer, allowAttribution: true })
  if (!page.trackable) return null
  const params: Record<string, unknown> = {
    page_location: page.location, page_title: page.title, page_referrer: page.referrer,
    locale: /^[a-z]{2}(?:-[A-Z]{2})?$/.test(context.locale) ? context.locale : 'en',
    country: /^[A-Z]{2}$/.test(context.country) ? context.country : 'US',
  }
  const payload = event.payload
  if (event.name === 'page_view') return { name: event.name, params }
  if (ECOMMERCE_EVENTS.has(event.name)) {
    if (typeof payload.currency !== 'string' || !/^[A-Z]{3}$/.test(payload.currency) || !Array.isArray(payload.items) || !payload.items.length || payload.items.length > 200) return null
    const items = payload.items.map(mapItem)
    if (items.some(item => !item)) return null
    let digits: number
    try { digits = new Intl.NumberFormat('en', { style: 'currency', currency: payload.currency }).resolvedOptions().maximumFractionDigits ?? 2 } catch { return null }
    const value = items.reduce((sum, item) => sum + Number(item!.price) * Number(item!.quantity), 0)
    if (!Number.isFinite(value)) return null
    Object.assign(params, { currency: payload.currency, value: Number(value.toFixed(digits)), items })
    if (payload.cartSurface === 'page' || payload.cartSurface === 'drawer') params.cart_surface = payload.cartSurface
    if (items[0]?.item_list_id) { params.item_list_id = items[0].item_list_id; params.item_list_name = items[0].item_list_name }
    return { name: event.name, params }
  }
  if (event.name === 'search') {
    const term = sanitizeSearchTerm(String(payload.searchTerm ?? ''))
    if (!term) return null
    params.search_term = term
    if (Number.isSafeInteger(payload.resultsCount) && Number(payload.resultsCount) >= 0) params.results_count = payload.resultsCount
    return { name: event.name, params }
  }
  if (NEWSLETTER_EVENTS.has(event.name)) {
    if (['delay', 'exit_intent', 'manual'].includes(String(payload.trigger))) params.trigger = payload.trigger
    if (safeAnalyticsText(payload.offerCode)) params.offer_code = payload.offerCode
    if (safeAnalyticsText(payload.offerLabel)) params.offer_label = payload.offerLabel
    return { name: event.name, params }
  }
  return null
}
