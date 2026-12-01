import type { PrivacyPermissions } from '../../types/analytics'
import { toGoogleConsent } from './privacy'

export interface ClarityConsentV2Payload {
  ad_Storage: 'granted' | 'denied'
  analytics_Storage: 'granted' | 'denied'
}

export type ClarityCommand = (command: 'consentv2', payload: ClarityConsentV2Payload) => void

export interface ClarityGlobalTarget {
  clarity?: unknown
}

export function toClarityConsentV2(permissions: PrivacyPermissions): ClarityConsentV2Payload {
  const consent = toGoogleConsent(permissions)
  return {
    ad_Storage: consent.ad_storage,
    analytics_Storage: consent.analytics_storage,
  }
}

/**
 * Propagate Shopify privacy permission updates to Microsoft Clarity's Consent API v2
 * only when Clarity has already been loaded by GTM. Never creates a stub or loads scripts.
 */
export function syncClarityConsent(
  permissions: PrivacyPermissions,
  target: ClarityGlobalTarget | undefined = typeof window !== 'undefined' ? (window as unknown as ClarityGlobalTarget) : undefined,
): boolean {
  const clarity = target?.clarity
  if (typeof clarity !== 'function') return false
  try {
    ;(clarity as ClarityCommand)('consentv2', toClarityConsentV2(permissions))
    return true
  }
  catch {
    return false
  }
}
