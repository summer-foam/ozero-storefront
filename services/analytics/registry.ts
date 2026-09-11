import type { AnalyticsEvent, AnalyticsSink } from '../../types/analytics'

/** Each browser application owns its destinations; no module-level SSR state. */
export function createAnalyticsRegistry() {
  const sinks = new Set<AnalyticsSink>()
  return {
    register(sink: AnalyticsSink) { sinks.add(sink); return () => { sinks.delete(sink) } },
    emit(event: AnalyticsEvent) {
      for (const sink of sinks) {
        try {
          const result = sink.send(event)
          if (result) void Promise.resolve(result).catch(() => {})
        } catch { /* Analytics must not affect commerce or another destination. */ }
      }
    },
    dispose() { sinks.clear() },
  }
}
