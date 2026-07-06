// @vitest-environment nuxt

import { beforeEach, describe, expect, it } from 'vitest'
import { CONSENT_COOKIE_NAME, CONSENT_VERSION } from '~~/config/consent'
import { useCookieConsent } from '~~/composables/useCookieConsent'

function clearConsentCookie() {
  document.cookie = `${CONSENT_COOKIE_NAME}=; Max-Age=0; path=/`
  useState('ozero-cookie-consent-state').value = null
  useState('ozero-cookie-preference-center-open').value = false
}

describe('useCookieConsent', () => {
  beforeEach(() => {
    clearConsentCookie()
    Object.defineProperty(navigator, 'globalPrivacyControl', {
      value: false,
      configurable: true,
    })
  })

  it('defaults to necessary only and shows the banner before a valid choice', () => {
    const consent = useCookieConsent()

    expect(consent.needsConsentBanner.value).toBe(true)
    expect(consent.hasConsent('necessary')).toBe(true)
    expect(consent.hasConsent('analytics')).toBe(false)
    expect(consent.allowsMarketing()).toBe(false)
  })

  it('accepts all optional categories', () => {
    const consent = useCookieConsent()

    consent.acceptAll()

    expect(consent.needsConsentBanner.value).toBe(false)
    expect(consent.currentConsent.value).toMatchObject({
      version: CONSENT_VERSION,
      categories: {
        necessary: true,
        preferences: true,
        analytics: true,
        marketing: true,
      },
      doNotSellOrShare: false,
      source: 'banner',
    })
  })

  it('rejects non-essential categories', () => {
    const consent = useCookieConsent()

    consent.rejectNonEssential()

    expect(consent.currentConsent.value).toMatchObject({
      categories: {
        necessary: true,
        preferences: false,
        analytics: false,
        marketing: false,
      },
      source: 'banner',
    })
  })

  it('saves granular preferences and forces marketing off for Do Not Sell or Share', () => {
    const consent = useCookieConsent()

    consent.savePreferences({
      preferences: true,
      analytics: true,
      marketing: true,
      doNotSellOrShare: true,
    })

    expect(consent.currentConsent.value).toMatchObject({
      categories: {
        necessary: true,
        preferences: true,
        analytics: true,
        marketing: false,
      },
      doNotSellOrShare: true,
      source: 'preference_center',
    })
    expect(consent.allowsMarketing()).toBe(false)
  })

  it('honors Global Privacy Control by disabling marketing', () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', {
      value: true,
      configurable: true,
    })
    const consent = useCookieConsent()

    consent.acceptAll()

    expect(consent.currentConsent.value).toMatchObject({
      categories: expect.objectContaining({ marketing: false }),
      doNotSellOrShare: true,
      source: 'gpc',
    })
  })
})
