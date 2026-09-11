import type { PrivacyPermissions } from '../../types/analytics'
import { DENIED_PERMISSIONS, toGoogleConsent } from './privacy'

/** One loader and one initialization per destination in this app lifetime. */
export function createGoogleTransport(options: {
  load: () => Promise<unknown>
  push: (message: Record<string, unknown>) => void
  context: () => Record<string, unknown> | null
  ready: () => void
  fail: () => void
}) {
  let permissions = { ...DENIED_PERMISSIONS }
  let started = false
  let loaded = false
  let disposed = false
  let analyticsInitialized = false
  let adsInitialized = false
  function apply() {
    if (!loaded || disposed) return
    options.push({ event: 'ozero_consent_update', ozero_consent: toGoogleConsent(permissions) })
    const params = options.context()
    if (params && permissions.ready && permissions.analytics && !analyticsInitialized) {
      options.push({ event: 'ozero_analytics_ready', ozero_params: params })
      analyticsInitialized = true
    }
    if (params && permissions.ready && permissions.marketing && !adsInitialized) {
      options.push({ event: 'ozero_ads_ready', ozero_params: params })
      adsInitialized = true
    }
    options.ready()
  }
  return {
    update(value: PrivacyPermissions) {
      if (disposed) return
      permissions = { ...value }
      if (loaded) { apply(); return }
      if (started || !value.ready || (!value.analytics && !value.marketing)) return
      started = true
      try {
        void options.load().then(() => { loaded = true; apply() }).catch(() => { if (!disposed) options.fail() })
      } catch { options.fail() }
    },
    dispose() { disposed = true },
  }
}
