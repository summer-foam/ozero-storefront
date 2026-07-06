// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import CookieConsentBanner from '~~/components/compliance/CookieConsentBanner.vue'
import { CONSENT_COOKIE_NAME } from '~~/config/consent'
import { useCookieConsent } from '~~/composables/useCookieConsent'

const stubs = {
  NuxtLink: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
}

function clearConsentCookie() {
  document.cookie = `${CONSENT_COOKIE_NAME}=; Max-Age=0; path=/`
  useState('ozero-cookie-consent-state').value = null
  useState('ozero-cookie-preference-center-open').value = false
}

describe('CookieConsentBanner', () => {
  beforeEach(() => {
    clearConsentCookie()
  })

  it('renders consent actions and policy links before a choice is saved', () => {
    const wrapper = mount(CookieConsentBanner, { global: { stubs } })

    expect(wrapper.text()).toContain('We use cookies to improve your experience')
    expect(wrapper.text()).toContain('Manage preferences')
    expect(wrapper.text()).toContain('Reject non-essential')
    expect(wrapper.text()).toContain('Accept all')
    expect(wrapper.find('a[href="/policies/cookies"]').exists()).toBe(true)
    expect(wrapper.find('a[href="/policies/privacy"]').exists()).toBe(true)
  })

  it('accepts all categories from the banner', async () => {
    const wrapper = mount(CookieConsentBanner, { global: { stubs } })

    await wrapper.findAll('button').find((button) => button.text() === 'Accept all')?.trigger('click')

    const consent = useCookieConsent()
    expect(consent.hasConsent('analytics')).toBe(true)
    expect(consent.allowsMarketing()).toBe(true)
  })

  it('opens the preference center from the banner', async () => {
    const wrapper = mount(CookieConsentBanner, { global: { stubs } })

    await wrapper.findAll('button').find((button) => button.text() === 'Manage preferences')?.trigger('click')

    expect(useCookieConsent().isPreferenceCenterOpen.value).toBe(true)
  })
})
