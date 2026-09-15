import { parseAnalyticsConfig } from '~~/config/analytics-runtime'
import { createAnalyticsRuntime, type AnalyticsRuntime } from '~~/services/analytics/runtime'
import { createGtmSink } from '~~/services/analytics/gtm.sink'
import { createGoogleTransport } from '~~/services/analytics/google-transport'
import { sanitizePage } from '~~/services/analytics/privacy'
import type { PrivacyPermissions } from '~~/types/analytics'
import { createPageLifecycle } from '~~/services/analytics/page-lifecycle'
import type { ShopifyPrivacyController } from '~~/services/analytics/shopify-privacy.client'
import { createAnalyticsRegistry } from '~~/services/analytics/registry'

export default defineNuxtPlugin<{ analytics: AnalyticsRuntime }>({
  name: 'analytics',
  dependsOn: ['customer-privacy'],
  setup(nuxtApp) {
    const config = useRuntimeConfig()
    const router = useRouter()
    const market = useStorefrontMarket()
    const settings = parseAnalyticsConfig(config.public.analytics)
    const googleWindow = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
    const push = (value: Record<string, unknown>) => { (googleWindow.dataLayer ??= []).push(value) }
    const sink = createGtmSink(push)
    const registry = createAnalyticsRegistry()
    registry.register({ send: event => { sink.send({ name: event.name, params: event.payload }) } })
    registry.register({
      send(event) {
        window.dispatchEvent(new CustomEvent('ozero:track', { detail: structuredClone({ name: event.name, params: event.payload }) }))
      },
    })
    const runtime = createAnalyticsRuntime({
      config: settings, hostname: location.hostname, isMock: config.public.useMock === true,
      now: Date.now,
      send(event) {
        registry.emit({ name: event.name, payload: event.params })
      },
    })
    let disposed = false
    const pages = createPageLifecycle(router.currentRoute.value.fullPath)
    let listViewId = 0
    const listKey = (path: string) => {
      const url = new URL(path, location.origin)
      url.hash = ''; url.searchParams.delete('page')
      return url.pathname + url.search
    }
    let currentListKey = listKey(location.href)
    let rawLocation = location.href
    let previousLocation = document.referrer
    let loader: ReturnType<typeof useScriptGoogleTagManager> | undefined

    function setContext() {
      if (!pages.ready || disposed) return
      runtime.setContext({
        pageLocation: rawLocation, pageTitle: document.title, pageReferrer: previousLocation,
        locale: market.locale?.value ?? 'en', country: market.countryCode?.value ?? 'US', navigationId: pages.id, listViewId,
      })
      const state = runtime.getState()
      googleWindow.gtag?.('set', {
        page_location: state.context.pageLocation || `${location.origin}/private`,
        page_title: state.context.pageTitle,
        page_referrer: state.context.pageReferrer,
      })
      runtime.trackOnce('page', { name: 'page_view', payload: {} })
      if (state.enabled && state.context.pageLocation && !state.context.pageLocation.endsWith('/private')) transport.update(state.permissions)
    }
    const transport = createGoogleTransport({
      load: async () => {
        // No GTM composable or script is created until config and consent allow it.
        loader ??= await nuxtApp.runWithContext(() => useScriptGoogleTagManager({
          id: settings.gtmId, scriptOptions: { trigger: 'manual' },
          onBeforeGtmStart() {
            const context = runtime.getState().context
            googleWindow.gtag?.('set', { page_location: context.pageLocation, page_title: context.pageTitle, page_referrer: context.pageReferrer })
          },
        }))
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
          await Promise.race([
            loader.load(),
            new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Tag load timed out')), 10_000) }),
          ])
        } finally { clearTimeout(timer) }
      },
      push,
      context: () => {
        const context = runtime.getState().context
        if (!context.pageLocation || context.pageLocation.endsWith('/private')) return null
        return { page_location: context.pageLocation, page_title: context.pageTitle, page_referrer: context.pageReferrer, locale: context.locale, country: context.country }
      },
      ready: () => { runtime.setTransportReady(true) },
      fail: () => { runtime.failTransport() },
    })
    function applyPermissions(permissions: PrivacyPermissions) {
      runtime.setTransportReady(false)
      runtime.setPermissions(permissions)
      setContext()
      if (loader && runtime.getState().enabled) transport.update(permissions)
    }
    const privacy = nuxtApp.$shopifyPrivacy as ShopifyPrivacyController | undefined
    const unsubscribePrivacy = privacy?.subscribe(applyPermissions)
    if (privacy) applyPermissions(privacy.getPermissions())

    // Update defaults before an SPA route can expose a private URL or title.
    const removeBefore = router.beforeEach(to => {
      const page = sanitizePage({ url: new URL(to.fullPath, location.origin).href, title: 'OZERO', referrer: '', allowAttribution: runtime.getState().permissions.marketing })
      googleWindow.gtag?.('set', { page_location: page.location || `${location.origin}/private`, page_title: page.title, page_referrer: '' })
    })
    const removeAfter = router.afterEach((to, _from, failure) => {
      if (!pages.commit(to.fullPath, Boolean(failure))) return
      const nextListKey = listKey(to.fullPath)
      if (nextListKey !== currentListKey) { currentListKey = nextListKey; listViewId++ }
      previousLocation = runtime.getState().context.pageLocation || previousLocation
      rawLocation = new URL(to.fullPath, location.origin).href
      runtime.setContext({ ...runtime.getState().context, pageLocation: '', navigationId: pages.id, listViewId })
    })
    async function finish() {
      if (disposed) return
      const navigation = pages.id
      await nextTick()
      // Nuxt readiness callbacks can outlive unmount or the test DOM environment.
      if (disposed || typeof requestAnimationFrame !== 'function') return
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      if (disposed || typeof window === 'undefined' || typeof document === 'undefined' || !pages.complete(navigation)) return
      setContext()
    }
    const removePage = nuxtApp.hook('page:finish', finish)
    // Query-only navigation reuses the page component and does not resolve Suspense again.
    const removeLoadingEnd = nuxtApp.hook('page:loading:end', finish)
    onNuxtReady(finish)
    const stopMarket = watch(() => market.countryCode?.value, setContext)
    function dispose() {
      disposed = true
      unsubscribePrivacy?.(); removeBefore(); removeAfter(); removePage(); removeLoadingEnd(); stopMarket()
      transport.dispose(); runtime.dispose(); registry.dispose()
    }
    nuxtApp.vueApp.onUnmount(dispose)
    if (import.meta.hot) import.meta.hot.dispose(dispose)
    return { provide: { analytics: runtime } }
  },
})
