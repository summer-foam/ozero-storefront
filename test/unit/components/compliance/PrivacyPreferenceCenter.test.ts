// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import PrivacyPreferenceCenter from '~~/components/compliance/PrivacyPreferenceCenter.vue'
import { CONSENT_COOKIE_NAME } from '~~/config/consent'
import { useCookieConsent } from '~~/composables/useCookieConsent'

const stubs = {
  Teleport: true,
  Transition: false,
  UIcon: {
    props: ['name'],
    template: '<i :data-icon="name" />',
  },
}

function clearConsentCookie() {
  document.cookie = `${CONSENT_COOKIE_NAME}=; Max-Age=0; path=/`
  useState('ozero-cookie-consent-state').value = null
  useState('ozero-cookie-preference-center-open').value = false
}

function mountOpenCenter() {
  const consent = useCookieConsent()
  consent.openPreferenceCenter()
  return mount(PrivacyPreferenceCenter, { global: { stubs } })
}

describe('PrivacyPreferenceCenter', () => {
  beforeEach(() => {
    clearConsentCookie()
    useCookieConsent().closePreferenceCenter()
  })

  it('renders category controls when open', () => {
    const wrapper = mountOpenCenter()

    expect(wrapper.text()).toContain('Cookie Preferences')
    expect(wrapper.text()).toContain('Strictly necessary')
    expect(wrapper.text()).toContain('Analytics')
    expect(wrapper.text()).toContain('Do Not Sell or Share My Personal Information')
    expect(wrapper.find('#cookie-category-necessary').attributes('disabled')).toBeDefined()
  })

  it('saves selected optional categories', async () => {
    const wrapper = mountOpenCenter()

    await wrapper.find('#cookie-category-preferences').setValue(true)
    await wrapper.find('#cookie-category-analytics').setValue(true)
    await wrapper.findAll('button').find((button) => button.text() === 'Save choices')?.trigger('click')

    const consent = useCookieConsent()
    expect(consent.hasConsent('preferences')).toBe(true)
    expect(consent.hasConsent('analytics')).toBe(true)
    expect(consent.hasConsent('marketing')).toBe(false)
  })

  it('forces marketing off when Do Not Sell or Share is selected', async () => {
    const wrapper = mountOpenCenter()

    await wrapper.find('#cookie-category-marketing').setValue(true)
    await wrapper.find('#do-not-sell-share').setValue(true)
    await wrapper.findAll('button').find((button) => button.text() === 'Save choices')?.trigger('click')

    const consent = useCookieConsent()
    expect(consent.doNotSellOrShare.value).toBe(true)
    expect(consent.hasConsent('marketing')).toBe(false)
    expect(consent.allowsMarketing()).toBe(false)
  })
})
