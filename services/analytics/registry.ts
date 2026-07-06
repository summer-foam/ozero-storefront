import type { AnalyticsEvent, AnalyticsSink } from '~~/types/analytics'
import type { ConsentCategory } from '~~/types/consent'

const sinks: AnalyticsSink[] = []
let consentResolver: ((category: ConsentCategory) => boolean) | null = null

/** Register a destination. Sinks are registered once at app start (plugin). */
export function registerSink(sink: AnalyticsSink): void {
  sinks.push(sink)
}

/** Bind the current cookie-consent resolver used to filter consent-aware sinks. */
export function setAnalyticsConsentResolver(resolver: ((category: ConsentCategory) => boolean) | null): void {
  consentResolver = resolver
}

/** Test helper — clears all registered sinks. */
export function resetSinks(): void {
  sinks.length = 0
  consentResolver = null
}

function canSendToSink(sink: AnalyticsSink): boolean {
  if (!sink.requiredConsent?.length) return true
  if (!consentResolver) return false
  return sink.requiredConsent.every((category) => consentResolver?.(category))
}

/**
 * Fan an event out to every sink. Fire-and-forget: a failing sink is isolated
 * (logged in dev) and never blocks the caller or its peers.
 */
export function emit(event: AnalyticsEvent): void {
  for (const sink of sinks) {
    if (!canSendToSink(sink)) continue
    try {
      sink.send(event)
    } catch (err) {
      if (import.meta.dev) console.warn('[analytics] sink failed', err)
    }
  }
}
