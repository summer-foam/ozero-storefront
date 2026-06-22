import type { AnalyticsEvent, AnalyticsSink } from '~~/types/analytics'

const sinks: AnalyticsSink[] = []

/** Register a destination. Sinks are registered once at app start (plugin). */
export function registerSink(sink: AnalyticsSink): void {
  sinks.push(sink)
}

/** Test helper — clears all registered sinks. */
export function resetSinks(): void {
  sinks.length = 0
}

/**
 * Fan an event out to every sink. Fire-and-forget: a failing sink is isolated
 * (logged in dev) and never blocks the caller or its peers.
 */
export function emit(event: AnalyticsEvent): void {
  for (const sink of sinks) {
    try {
      sink.send(event)
    } catch (err) {
      if (import.meta.dev) console.warn('[analytics] sink failed', err)
    }
  }
}
