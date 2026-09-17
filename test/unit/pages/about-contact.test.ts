// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ContactPage from '~~/app/pages/contact.vue'

const TurnstileChallenge = defineComponent({
  name: 'TurnstileChallenge',
  props: ['siteKey', 'action', 'mode', 'resetKey'],
  emits: ['ready', 'verified', 'expired', 'error'],
  template: `<div data-turnstile>
    <button data-ready type="button" @click="$emit('ready')">Ready</button>
    <button data-verify type="button" @click="$emit('verified', 'contact-token')">Verify</button>
    <button data-expire type="button" @click="$emit('expired')">Expire</button>
    <button data-error type="button" @click="$emit('error', new Error('blocked'))">Error</button>
  </div>`,
})

const stubs = {
  NuxtImg: {
    props: ['src', 'alt'],
    template: '<img :src="src" :alt="alt" />',
  },
  NuxtLink: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  NuxtLinkLocale: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  RouterLink: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  UIcon: {
    props: ['name'],
    template: '<i :data-icon="name" />',
  },
  TurnstileChallenge,
}

function setContactCaptcha(provider: 'none' | 'turnstile') {
  const config = useRuntimeConfig().public as Record<string, unknown> & {
    contactCaptchaProvider?: string
    turnstileManagedSiteKey?: string
  }
  config.contactCaptchaProvider = provider
  config.turnstileManagedSiteKey = 'managed-contact-site-key'
}

async function fillValidContactForm(wrapper: ReturnType<typeof mount>) {
  await wrapper.get('#contact-name').setValue('Ada')
  await wrapper.get('#contact-email').setValue('ada@example.com')
  await wrapper.get('#contact-category').setValue('order-support')
  await wrapper.get('#contact-subject').setValue('Order help')
  await wrapper.get('#contact-message').setValue('Please help me track my winter gloves.')
}

beforeEach(() => {
  setContactCaptcha('none')
  vi.stubGlobal('$fetch', vi.fn().mockResolvedValue({ ok: true, message: 'Accepted' }))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('about and contact pages', () => {
  it('renders the Contact page with support shortcuts, form fields, and honeypot control', () => {
    const wrapper = mount(ContactPage, {
      global: { stubs },
    })

    expect(wrapper.text()).toContain('How can we help?')
    expect(wrapper.text()).toContain('Order support')
    expect(wrapper.text()).toContain('Product advice')
    expect(wrapper.text()).toContain('Customer Care hours')
    expect(wrapper.find('form[aria-label="Contact customer care"]').exists()).toBe(true)
    expect(wrapper.find('input[name="company"][tabindex="-1"]').exists()).toBe(true)
    expect(wrapper.find('img[src="/generated/contact-support-winter-care.png"]').exists()).toBe(true)
    expect(wrapper.find('select#contact-category').exists()).toBe(true)
    expect(wrapper.find('input#contact-subject').attributes('required')).toBeDefined()
    expect(wrapper.find('input#contact-phone').attributes('type')).toBe('tel')
    expect(wrapper.find('input#contact-orderNumber').exists()).toBe(true)
    expect(wrapper.find('input[type="file"]').attributes('accept')).toBe('image/jpeg,image/png,image/webp')
    expect(wrapper.text()).toContain('5 images')
    expect(wrapper.text()).toContain('10 MB')
    expect(wrapper.find('a[href="/policies/privacy"]').exists()).toBe(true)
    expect(wrapper.find('a[href="/policies/terms"]').exists()).toBe(true)
    expect(wrapper.find('[data-turnstile]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('renders the Managed contact action and blocks submission until verification', async () => {
    setContactCaptcha('turnstile')
    const wrapper = mount(ContactPage, { global: { stubs } })
    let challenge = wrapper.getComponent(TurnstileChallenge)
    const submit = wrapper.get('button[type="submit"]')

    expect(challenge.props()).toMatchObject({
      siteKey: 'managed-contact-site-key',
      action: 'contact',
      mode: 'managed',
      resetKey: 0,
    })
    expect(submit.attributes('disabled')).toBeDefined()
    expect(wrapper.get('[role="status"]').text()).toContain('Loading verification')

    await wrapper.get('[data-ready]').trigger('click')
    expect(wrapper.get('[role="status"]').text()).toContain('Complete the verification challenge')

    await wrapper.get('[data-error]').trigger('click')
    expect(wrapper.get('[role="alert"]').text()).toContain('Verification is unavailable')
    const failedElement = challenge.element
    await wrapper.get('[data-challenge-retry]').trigger('click')
    challenge = wrapper.getComponent(TurnstileChallenge)
    expect(challenge.element).not.toBe(failedElement)
    expect(wrapper.get('[role="status"]').text()).toContain('Loading verification')

    await wrapper.get('[data-ready]').trigger('click')
    await fillValidContactForm(wrapper)
    await wrapper.get('form').trigger('submit')
    expect($fetch).not.toHaveBeenCalled()

    await wrapper.get('[data-verify]').trigger('click')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toContain('Verification complete')
    expect(submit.attributes('disabled')).toBeUndefined()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect($fetch).toHaveBeenCalledWith('/api/contact', expect.objectContaining({
      method: 'POST',
      body: expect.objectContaining({ captchaToken: 'contact-token' }),
    }))
    const previousChallenge = challenge
    challenge = wrapper.getComponent(TurnstileChallenge)
    expect(challenge.element).not.toBe(previousChallenge.element)
    expect(challenge.props('resetKey')).toBe(1)
    expect(submit.attributes('disabled')).toBeDefined()

    previousChallenge.vm.$emit('verified', 'late-contact-token')
    await nextTick()
    expect(submit.attributes('disabled')).toBeDefined()
    await wrapper.get('form').trigger('submit')
    expect($fetch).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('announces missing fields and focuses the first invalid control', async () => {
    const wrapper = mount(ContactPage, { attachTo: document.body, global: { stubs } })
    await wrapper.find('form').trigger('submit')
    await nextTick()
    expect(wrapper.find('[role="alert"]').text()).toContain('Check the highlighted fields')
    expect(document.activeElement?.id).toBe('contact-name')
    wrapper.unmount()
  })
})
