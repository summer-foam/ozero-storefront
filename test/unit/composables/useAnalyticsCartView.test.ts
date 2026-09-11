// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { effectScope, nextTick, ref, type Ref } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAnalyticsCartView } from '../../../composables/useAnalyticsCartView'
import { createAnalyticsRuntime, type AnalyticsRuntime } from '../../../services/analytics/runtime'
import type { Ga4Event } from '../../../types/analytics'
import type { CartItem } from '../../../types/cart'

const { track, trackOnce, page } = vi.hoisted(() => ({ track: vi.fn(), trackOnce: vi.fn(), page: {} as { navigationId: Ref<number>; ready: Ref<boolean>; allowed: Ref<boolean> } }))
mockNuxtImport('useAnalytics', () => () => ({ track, trackOnce }))
mockNuxtImport('useAnalyticsPage', () => () => page)
const item: CartItem = { id: 'line', productId: 'gid://shopify/Product/1', skuId: 'gid://shopify/ProductVariant/1', title: 'Gloves', quantity: 1, price: 10, image: '', currency: 'USD', variant: '' }
const context = { pageLocation: 'https://www.ozero.com/cart', pageTitle: 'Cart', pageReferrer: '', locale: 'en', country: 'US', navigationId: 1 }
const allowed = { ready: true, analytics: true, marketing: false, saleOfData: false }
let scope = effectScope()
let runtime: AnalyticsRuntime
let sent: Ga4Event[]
beforeEach(() => {
  scope = effectScope(); sent = []
  page.navigationId = ref(1); page.ready = ref(true); page.allowed = ref(true)
  runtime = createAnalyticsRuntime({ config: { enabled: true, environment: 'test', gtmId: 'GTM-TEST01', allowedHosts: ['localhost'], debug: false, itemContractVerified: false }, hostname: 'localhost', isMock: false, now: () => 0, send: event => { sent.push(event) } })
  runtime.setContext(context); runtime.setPermissions(allowed); runtime.setTransportReady(true)
  runtime.subscribe(() => {
    const state = runtime.getState()
    page.navigationId.value = state.context.navigationId
    page.allowed.value = state.enabled && state.permissions.ready && state.permissions.analytics
  })
  track.mockReset().mockImplementation((name, payload) => runtime.track({ name, payload }))
  trackOnce.mockReset().mockImplementation((key, name, payload, dedupeScope) => runtime.trackOnce(key, { name, payload }, dedupeScope))
})
afterEach(() => { scope.stop(); runtime.dispose(); vi.unstubAllGlobals() })
function setup(surface: 'page' | 'drawer', initial: CartItem[] = []) {
  const active = ref(surface === 'page'); const ready = ref(false); const items = ref(initial)
  scope.run(() => useAnalyticsCartView({ surface, active: () => active.value, ready: () => ready.value, items: () => items.value }))
  return { active, ready, items }
}
it('waits for stable nonempty cart, then sends a page view once per navigation', async () => {
  const state = setup('page')
  state.ready.value = true; await nextTick(); expect(sent).toHaveLength(0)
  state.items.value = [item]; await nextTick(); expect(sent).toHaveLength(1)
  expect(trackOnce).toHaveBeenLastCalledWith('view_cart:page', 'view_cart', expect.objectContaining({ cartSurface: 'page' }), 'navigation')
  state.items.value = [{ ...item, quantity: 2 }]; await nextTick(); expect(sent).toHaveLength(1)
  runtime.setContext({ ...context, navigationId: 2 }); await nextTick(); expect(sent).toHaveLength(2)
})
it('counts each drawer opening once and never counts an open refresh or add again', async () => {
  const state = setup('drawer', [item]); state.ready.value = true
  await nextTick(); expect(sent).toHaveLength(0)
  state.active.value = true; await nextTick(); expect(sent).toHaveLength(1)
  state.ready.value = false; await nextTick(); state.items.value = [{ ...item, quantity: 3 }]; state.ready.value = true
  runtime.setContext({ ...context, navigationId: 2 }); await nextTick(); expect(sent).toHaveLength(1)
  state.active.value = false; await nextTick(); state.active.value = true; await nextTick(); expect(sent).toHaveLength(2)
})
it('evaluates only the currently open ready view on a consent grant', async () => {
  runtime.setPermissions({ ...allowed, analytics: false })
  const state = setup('drawer', [item]); state.active.value = true; state.ready.value = true
  await nextTick(); expect(sent).toHaveLength(0)
  runtime.setPermissions(allowed); await nextTick(); expect(sent).toHaveLength(1)
  runtime.setPermissions({ ...allowed, analytics: false }); await nextTick()
  runtime.setPermissions(allowed); await nextTick(); expect(sent).toHaveLength(1)
})
it('does not emit while page context or cart is unready', async () => {
  page.ready.value = false
  const state = setup('page', [item]); state.ready.value = true
  await nextTick(); expect(sent).toHaveLength(0)
  page.ready.value = true; state.ready.value = false; await nextTick(); expect(sent).toHaveLength(0)
  state.ready.value = true; await nextTick(); expect(sent).toHaveLength(1)
})
it.each(['page', 'drawer'] as const)('reevaluates the current %s after a queued view is discarded by withdrawal', async (surface) => {
  runtime.setTransportReady(false)
  const state = setup(surface, [item]); state.active.value = true; state.ready.value = true
  await nextTick(); expect(sent).toHaveLength(0)
  expect([...track.mock.results, ...trackOnce.mock.results].some(result => result.value === 'queued')).toBe(true)
  runtime.setPermissions({ ...allowed, analytics: false }); await nextTick()
  runtime.setTransportReady(true); expect(sent).toHaveLength(0)
  runtime.setPermissions(allowed); await nextTick()
  expect(sent.map(event => event.name)).toEqual(['view_cart'])
  state.items.value = [{ ...item, quantity: 2 }]; await nextTick(); expect(sent).toHaveLength(1)
})
it('does not repeat a queued drawer view after transport flush and navigation', async () => {
  runtime.setTransportReady(false)
  const state = setup('drawer', [item]); state.active.value = true; state.ready.value = true
  await nextTick(); runtime.setTransportReady(true); expect(sent).toHaveLength(1)
  runtime.setContext({ ...context, navigationId: 2 }); await nextTick(); expect(sent).toHaveLength(1)
})
it('does not collide opening keys across drawer composable lifetimes', async () => {
  const first = setup('drawer', [item]); first.active.value = true; first.ready.value = true
  await nextTick(); expect(sent).toHaveLength(1)
  scope.stop(); scope = effectScope()
  const second = setup('drawer', [item]); second.active.value = true; second.ready.value = true
  await nextTick(); expect(sent).toHaveLength(2)
})
it('keeps drawer views safe and deduplicated when randomUUID is unavailable on nonsecure HTTP', async () => {
  vi.stubGlobal('crypto', {})
  const state = setup('drawer', [item]); state.active.value = true; state.ready.value = true
  await nextTick(); expect(sent).toHaveLength(1)
  state.items.value = [{ ...item, quantity: 2 }]; await nextTick(); expect(sent).toHaveLength(1)
  state.active.value = false; await nextTick(); state.active.value = true; await nextTick(); expect(sent).toHaveLength(2)
  scope.stop(); scope = effectScope()
  const second = setup('drawer', [item]); second.active.value = true; second.ready.value = true
  await nextTick(); expect(sent).toHaveLength(3)
})
