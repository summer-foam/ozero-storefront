// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { effectScope, nextTick, ref, type Ref } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAnalyticsBlog } from '../../../composables/useAnalyticsBlog'
import { createAnalyticsRuntime, type AnalyticsRuntime } from '../../../services/analytics/runtime'
import type { Ga4Event } from '../../../types/analytics'

const { track, trackOnce, page } = vi.hoisted(() => ({ track: vi.fn(), trackOnce: vi.fn(), page: {} as { navigationId: Ref<number>; ready: Ref<boolean>; allowed: Ref<boolean> } }))
mockNuxtImport('useAnalytics', () => () => ({ track, trackOnce }))
mockNuxtImport('useAnalyticsPage', () => () => page)
const context = { pageLocation: 'https://www.ozero.com/blog/winter', pageTitle: 'Winter', pageReferrer: '', locale: 'en', country: 'US', navigationId: 1 }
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
afterEach(() => { scope.stop(); runtime.dispose() })
function setup() {
  const article = ref({ slug: 'winter', id: 'gid://shopify/Article/123', category: 'care' as const })
  const slug = ref('winter'); const ready = ref(false)
  const api = scope.run(() => useAnalyticsBlog({ article: () => article.value, slug: () => slug.value, ready: () => ready.value }))!
  return { article, slug, ready, api }
}
it('waits for a settled matching article and deduplicates by slug and navigation', async () => {
  const state = setup()
  await nextTick(); expect(sent).toHaveLength(0)
  state.ready.value = true; await nextTick(); expect(sent).toHaveLength(1)
  expect(state.api.viewArticle()).toBe('dropped')
  state.slug.value = 'summer'; await nextTick(); expect(sent).toHaveLength(1)
  state.article.value = { ...state.article.value, slug: 'summer' }; await nextTick(); expect(sent).toHaveLength(2)
  runtime.setContext({ ...context, navigationId: 2 }); await nextTick(); expect(sent).toHaveLength(3)
})
it('drops unconsented clicks and only reevaluates the current view on grant', async () => {
  runtime.setPermissions({ ...allowed, analytics: false })
  const state = setup(); state.ready.value = true
  expect(state.api.selectArticleProduct('gid://shopify/Product/42')).toBe('dropped')
  expect(state.api.selectRelatedArticle('summer')).toBe('dropped')
  await nextTick(); expect(sent).toHaveLength(0)
  runtime.setPermissions(allowed); await nextTick()
  state.api.selectArticleProduct('gid://shopify/Product/42'); state.api.selectRelatedArticle('summer')
  expect(sent.map(event => event.name)).toEqual(['view_article', 'select_article_product', 'select_related_article'])
  runtime.setPermissions({ ...allowed, analytics: false }); await nextTick()
  runtime.setPermissions(allowed); await nextTick(); expect(sent).toHaveLength(3)
})
it('reevaluates a queued view discarded on consent withdrawal', async () => {
  runtime.setTransportReady(false)
  const state = setup(); state.ready.value = true; await nextTick()
  expect(trackOnce.mock.results.at(-1)?.value).toBe('queued')
  runtime.setPermissions({ ...allowed, analytics: false }); await nextTick()
  runtime.setTransportReady(true); expect(sent).toHaveLength(0)
  runtime.setPermissions(allowed); await nextTick(); expect(sent).toHaveLength(1)
})
it('blocks views and clicks until page context is ready', async () => {
  page.ready.value = false
  const state = setup(); state.ready.value = true; await nextTick()
  expect(state.api.selectRelatedArticle('summer')).toBe('dropped')
  expect(sent).toHaveLength(0)
  page.ready.value = true; await nextTick(); expect(sent).toHaveLength(1)
})
