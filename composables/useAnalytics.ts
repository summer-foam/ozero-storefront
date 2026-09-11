import type { AnalyticsEventMap, AnalyticsEventName, TrackResult } from '~~/types/analytics'

/**
 * Emit a storefront analytics event to all registered sinks. Sinks are wired
 * in `app/plugins/analytics.client.ts`, so on the server (no client plugin)
 * `track` is a safe no-op — browse logging is client-side.
 */
export function useAnalytics() {
  const runtime = import.meta.client ? tryUseNuxtApp()?.$analytics : undefined
  function track<K extends AnalyticsEventName>(name: K, payload: AnalyticsEventMap[K]): TrackResult {
    try { return runtime?.track({ name, payload: payload as Record<string, unknown> }) ?? 'dropped' }
    catch { return 'dropped' }
  }
  function trackOnce<K extends AnalyticsEventName>(key: string, name: K, payload: AnalyticsEventMap[K], scope?: 'navigation' | 'list' | 'view'): TrackResult {
    try { return runtime?.trackOnce(key, { name, payload: payload as Record<string, unknown> }, scope) ?? 'dropped' }
    catch { return 'dropped' }
  }
  return { track, trackOnce }
}
