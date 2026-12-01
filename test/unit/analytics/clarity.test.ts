import { describe, expect, it, vi } from 'vitest'
import { syncClarityConsent, toClarityConsentV2 } from '../../../services/analytics/clarity'

describe('Microsoft Clarity Consent API v2 bridge', () => {
  it('maps privacy permissions to Clarity consentv2 casing and defaults denied when not ready', () => {
    expect(toClarityConsentV2({ ready: false, analytics: true, marketing: true, saleOfData: true })).toEqual({
      ad_Storage: 'denied',
      analytics_Storage: 'denied',
    })
    expect(toClarityConsentV2({ ready: true, analytics: true, marketing: false, saleOfData: false })).toEqual({
      ad_Storage: 'denied',
      analytics_Storage: 'granted',
    })
    expect(toClarityConsentV2({ ready: true, analytics: true, marketing: true, saleOfData: false })).toEqual({
      ad_Storage: 'granted',
      analytics_Storage: 'granted',
    })
  })

  it('does nothing and never creates a global stub when Clarity is not loaded', () => {
    const target: { clarity?: unknown } = {}
    expect(syncClarityConsent({ ready: true, analytics: true, marketing: true, saleOfData: true }, target)).toBe(false)
    expect('clarity' in target).toBe(false)
  })

  it('propagates consent grants and withdrawals to window.clarity via consentv2', () => {
    const clarity = vi.fn()
    const target = { clarity }

    expect(syncClarityConsent({ ready: true, analytics: true, marketing: false, saleOfData: false }, target)).toBe(true)
    expect(clarity).toHaveBeenLastCalledWith('consentv2', {
      ad_Storage: 'denied',
      analytics_Storage: 'granted',
    })

    expect(syncClarityConsent({ ready: true, analytics: false, marketing: false, saleOfData: false }, target)).toBe(true)
    expect(clarity).toHaveBeenLastCalledWith('consentv2', {
      ad_Storage: 'denied',
      analytics_Storage: 'denied',
    })
  })

  it('isolates third-party errors thrown by window.clarity', () => {
    const clarity = vi.fn(() => { throw new Error('clarity failed') })
    expect(() => syncClarityConsent({ ready: true, analytics: true, marketing: true, saleOfData: true }, { clarity })).not.toThrow()
    expect(syncClarityConsent({ ready: true, analytics: true, marketing: true, saleOfData: true }, { clarity })).toBe(false)
  })
})
