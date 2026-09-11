import type { CartItem } from '~~/types/cart'
import { watch } from 'vue'
import { buildCartAnalyticsPayload } from '~~/services/analytics/cart-events'

let drawerSequence = 0

/** Count a visible, settled cart once per page navigation or drawer opening. */
export function useAnalyticsCartView(options: {
  surface: 'page' | 'drawer'
  active: () => boolean
  ready: () => boolean
  items: () => readonly CartItem[]
}) {
  const analytics = useAnalytics()
  const page = useAnalyticsPage()
  // Private dedupe identity, never sent or used for security. LAN HTTP may not
  // expose randomUUID; a local sequence still separates composable lifetimes.
  const drawerId = options.surface === 'drawer'
    ? globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}-${++drawerSequence}`
    : ''
  let opening = 0

  // Observe each opening synchronously, including close/reopen within one tick.
  watch(options.active, (active) => { if (active) opening++ }, { flush: 'sync' })
  watch([options.active, options.ready, options.items, page.navigationId, page.ready, page.allowed], () => {
    if (!options.active() || !options.ready() || !page.ready.value || !page.allowed.value) return
    try {
      const payload = buildCartAnalyticsPayload(options.items())
      if (!payload) return
      payload.cartSurface = options.surface
      // The runtime owns accepted and queued keys. A withdrawn queued view may
      // be evaluated again on grant; a delivered opening survives navigation.
      if (options.surface === 'page') analytics.trackOnce('view_cart:page', 'view_cart', payload, 'navigation')
      else analytics.trackOnce(`view_cart:drawer:${drawerId}:${opening}`, 'view_cart', payload, 'view')
    } catch { /* Optional analytics cannot interfere with the cart UI. */ }
  }, { immediate: true, deep: true })
}
