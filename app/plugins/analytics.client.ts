import type { AnalyticsSink } from '~~/types/analytics'
import { registerSink, setAnalyticsConsentResolver } from '~~/services/analytics/registry'
import { toAccessLog } from '~~/services/adapters/analytics.adapter'
import { createAccessLogger } from '~~/services/api/analytics'

export default defineNuxtPlugin(() => {
  const { hasConsent } = useCookieConsent()
  setAnalyticsConsentResolver(hasConsent)

  // Bind the API client once inside Nuxt context.
  const log = createAccessLogger()

  // 1) Real Phase 1 sink — backend visitor behaviour log (fire-and-forget).
  const accessLogSink: AnalyticsSink = {
    requiredConsent: ['analytics'],
    send(event) {
      const dto = toAccessLog(event)
      if (!dto) return
      log(dto).catch((err) => {
        if (import.meta.dev) console.warn('[analytics] accessLog failed', err)
      })
    },
  }

  // 2) In-page event bus — preserves the original decoupled-listener hook,
  // but keeps future third-party listeners behind analytics consent.
  const eventBusSink: AnalyticsSink = {
    requiredConsent: ['analytics'],
    send(event) {
      window.dispatchEvent(new CustomEvent('ozero:track', { detail: event }))
    },
  }

  // TODO(Phase 2): register a GA4/GTM sink here once a measurement ID exists.

  registerSink(accessLogSink)
  registerSink(eventBusSink)
})
