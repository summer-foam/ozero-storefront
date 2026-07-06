// @vitest-environment nuxt

import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useCurrency } from '~~/composables/useCurrency'
import { useCookieConsent } from '~~/composables/useCookieConsent'
import { CONSENT_COOKIE_NAME } from '~~/config/consent'

describe('useCurrency', () => {
  beforeEach(() => {
    document.cookie = 'ozero_currency=; Max-Age=0; path=/'
    document.cookie = `${CONSENT_COOKIE_NAME}=; Max-Age=0; path=/`
    useState('ozero-cookie-consent-state').value = null
    useState('ozero-cookie-preference-center-open').value = false
  })

  it('defaults to the USD display currency', () => {
    const { currency } = useCurrency()

    expect(currency.value).toBe('USD')
  })

  it('normalizes a selected currency code without persisting before preferences consent', () => {
    const { currency, setCurrency } = useCurrency()

    setCurrency(' eur ')

    expect(currency.value).toBe('EUR')
    expect(useCookie<string | null>('ozero_currency').value).not.toBe('EUR')
  })

  it('persists a selected currency code when preferences consent is granted', async () => {
    useCookieConsent().savePreferences({ preferences: true, analytics: false, marketing: false })
    const { currency, setCurrency } = useCurrency()

    setCurrency(' eur ')
    await nextTick()

    expect(currency.value).toBe('EUR')
    expect(useCookie<string | null>('ozero_currency').value).toBe('EUR')
  })

  it('formats with the selected currency unless a per-call currency is supplied', () => {
    const { format, setCurrency } = useCurrency()
    setCurrency('eur')

    expect(format(12)).toBe('€12.00')
    expect(format(12, 'USD')).toBe('$12.00')
  })
})
