import { isAnalyticsAllowed, type AnalyticsConfig } from '../../config/analytics-runtime'
import type { AnalyticsContext, AnalyticsEvent, Ga4Event, PrivacyPermissions, TrackResult } from '../../types/analytics'
import { ECOMMERCE_EVENTS, toGa4Event } from '../adapters/ga4.adapter'
import { DENIED_PERMISSIONS, sanitizePage } from './privacy'

export interface AnalyticsRuntimeState {
  enabled: boolean
  ready: boolean
  permissions: PrivacyPermissions
  context: AnalyticsContext
}
export interface AnalyticsRuntime {
  track(event: AnalyticsEvent): TrackResult
  trackOnce(key: string, event: AnalyticsEvent, scope?: 'navigation' | 'list' | 'view'): TrackResult
  setContext(context: AnalyticsContext): void
  setPermissions(permissions: PrivacyPermissions): void
  setTransportReady(ready: boolean): void
  failTransport(): void
  getState(): AnalyticsRuntimeState
  subscribe(listener: () => void): () => void
  dispose(): void
}

export function createAnalyticsRuntime(options: {
  config: AnalyticsConfig; hostname: string; isMock: boolean
  send: (event: Ga4Event) => void | Promise<void>; now: () => number
  enabledOverride?: boolean
}): AnalyticsRuntime {
  let disposed = false
  let ready = false
  let failed = false
  let permissions = { ...DENIED_PERMISSIONS }
  let context: AnalyticsContext = { pageLocation: '', pageReferrer: '', pageTitle: '', locale: 'en', country: 'US', navigationId: 0 }
  const enabled = options.enabledOverride !== undefined
    ? options.enabledOverride
    : isAnalyticsAllowed(options.config, options.hostname, options.isMock)
  const listeners = new Set<() => void>()
  const sentKeys = new Set<string>()
  let queue: Array<{ event: Ga4Event; time: number; key?: string }> = []
  const notify = () => { for (const listener of listeners) { try { listener() } catch { /* Isolate observers. */ } } }
  const canTrack = () => enabled && !disposed && !failed && permissions.ready && permissions.analytics
  function send(event: Ga4Event) {
    try { const result = options.send(event); if (result) void result.catch(() => {}) } catch { /* Never enter the business error path. */ }
  }
  function track(event: AnalyticsEvent, key?: string): TrackResult {
    const now = options.now()
    queue = queue.filter(item => now - item.time <= 10_000)
    if (!canTrack() || (key && (sentKeys.has(key) || queue.some(item => item.key === key)))) return 'dropped'
    if (options.config.environment === 'production' && !options.config.itemContractVerified && ECOMMERCE_EVENTS.has(event.name)) return 'dropped'
    const mapped = toGa4Event(event, context)
    if (!mapped) return 'dropped'
    if (options.config.debug && options.config.environment === 'test') mapped.params.debug_mode = true
    if (ready) { send(mapped); if (key) sentKeys.add(key); return 'sent' }
    if (queue.length === 50) queue.shift()
    queue.push({ event: structuredClone(mapped), time: now, key })
    return 'queued'
  }
  return {
    track: event => track(event),
    trackOnce: (key, event, scope) => track(event, scope === 'view' ? `view:${key}` : scope === 'list' ? `list:${context.listViewId ?? context.navigationId}:${key}` : `nav:${context.navigationId}:${key}`),
    setContext(value) {
      if (disposed) return
      const page = sanitizePage({ url: value.pageLocation, title: value.pageTitle, referrer: value.pageReferrer, allowAttribution: permissions.ready && permissions.marketing })
      if (value.navigationId !== context.navigationId) for (const key of sentKeys) { if (key.startsWith('nav:')) sentKeys.delete(key) }
      if ((value.listViewId ?? value.navigationId) !== (context.listViewId ?? context.navigationId)) for (const key of sentKeys) { if (key.startsWith('list:')) sentKeys.delete(key) }
      context = { ...value, pageLocation: page.location, pageTitle: page.title, pageReferrer: page.referrer }
      if (!page.trackable && value.pageLocation) queue = []
      notify()
    },
    setPermissions(value) {
      if (disposed) return
      permissions = { ...value }
      if (!permissions.ready || !permissions.analytics) queue = []
      if (!permissions.ready || !permissions.marketing) {
        const page = sanitizePage({ url: context.pageLocation, title: context.pageTitle, referrer: context.pageReferrer })
        context = { ...context, pageLocation: page.location }
        queue = queue.map(entry => {
          const clean = sanitizePage({ url: String(entry.event.params.page_location ?? ''), title: String(entry.event.params.page_title ?? ''), referrer: String(entry.event.params.page_referrer ?? '') })
          return { ...entry, event: { ...entry.event, params: { ...entry.event.params, page_location: clean.location } } }
        })
      }
      notify()
    },
    setTransportReady(value) {
      if (disposed || failed) return
      ready = value
      if (ready && canTrack()) {
        const pending = queue; queue = []
        for (const entry of pending) {
          if (options.now() - entry.time > 10_000) continue
          send(entry.event)
          if (entry.key?.startsWith('view:') || entry.key?.startsWith(`nav:${context.navigationId}:`) || entry.key?.startsWith(`list:${context.listViewId ?? context.navigationId}:`)) sentKeys.add(entry.key)
        }
      }
      notify()
    },
    failTransport() { failed = true; ready = false; queue = []; notify() },
    getState: () => ({ enabled: enabled && !disposed && !failed, ready, permissions: { ...permissions }, context: { ...context } }),
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
    dispose() { disposed = true; queue = []; sentKeys.clear(); listeners.clear() },
  }
}
