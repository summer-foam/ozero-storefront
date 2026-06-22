import type { AnalyticsEvent } from '~~/types/analytics'
import { emit } from '~~/services/analytics/registry'

/**
 * Emit a storefront analytics event to all registered sinks. Sinks are wired
 * in `app/plugins/analytics.client.ts`, so on the server (no client plugin)
 * `track` is a safe no-op — browse logging is client-side.
 */
export function useAnalytics() {
  function track(name: string, payload: Record<string, unknown> = {}) {
    const event: AnalyticsEvent = { name, payload }
    emit(event)
  }

  return { track }
}
