// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NewsletterPopup from '~~/components/marketing/NewsletterPopup.vue'

const componentMocks = vi.hoisted(() => ({
  subscribeNewsletter: vi.fn(),
  track: vi.fn(),
}))

vi.mock('~~/services/api/newsletter', () => ({
  subscribeNewsletter: componentMocks.subscribeNewsletter,
}))

vi.mock('~~/composables/useAnalytics', () => ({
  useAnalytics: () => ({ track: componentMocks.track }),
}))

const stubs = {
  Teleport: true,
  Transition: false,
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
  UIcon: {
    props: ['name'],
    template: '<i :data-icon="name" />',
  },
}

function mountPopup() {
  return mount(NewsletterPopup, {
    props: {
      modelValue: true,
      trigger: 'delay',
    },
    global: { stubs },
  })
}

describe('NewsletterPopup', () => {
  beforeEach(async () => {
    componentMocks.subscribeNewsletter.mockReset()
    componentMocks.track.mockReset()
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    })
    await useRouter().push('/collections/gloves')
  })

  it('shows an error for empty email and does not request the API', async () => {
    const wrapper = mountPopup()

    await wrapper.find('form').trigger('submit')

    expect(wrapper.text()).toContain('Please enter your email address.')
    expect(componentMocks.subscribeNewsletter).not.toHaveBeenCalled()
  })

  it('explains that submitting opts in to marketing emails', () => {
    expect(mountPopup().text()).toContain('By signing up, you agree to receive marketing emails from OZERO.')
  })

  it('ignores repeated form submission while the first request is pending', async () => {
    componentMocks.subscribeNewsletter.mockReturnValue(new Promise(() => {}))
    const wrapper = mountPopup()
    await wrapper.find('input[type="email"]').setValue('shopper@example.com')
    await wrapper.find('form').trigger('submit')
    await wrapper.find('form').trigger('submit')
    expect(componentMocks.subscribeNewsletter).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('subscribed')).toBeUndefined()
  })

  it('shows an error for invalid email and does not request the API', async () => {
    const wrapper = mountPopup()

    await wrapper.find('input[type="email"]').setValue('not-an-email')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.text()).toContain('Please enter a valid email address.')
    expect(componentMocks.subscribeNewsletter).not.toHaveBeenCalled()
  })

  it('disables the submit action while a valid subscription is pending', async () => {
    componentMocks.subscribeNewsletter.mockReturnValue(new Promise(() => {}))
    const wrapper = mountPopup()

    await wrapper.find('input[type="email"]').setValue(' shopper@example.com ')
    await wrapper.find('form').trigger('submit')

    const submit = wrapper.find('button[type="submit"]')
    expect(submit.attributes('disabled')).toBeDefined()
    expect(componentMocks.subscribeNewsletter).toHaveBeenCalledWith('shopper@example.com')
    expect(componentMocks.track).toHaveBeenCalledWith('newsletter_popup_submit', expect.objectContaining({
      offerCode: 'WELCOME15',
      offerLabel: '15% off',
      trigger: 'delay',
      pagePath: '/collections/gloves',
    }))
  })

  it('shows the fixed coupon code and emits subscribed after successful subscription', async () => {
    componentMocks.subscribeNewsletter.mockResolvedValue({ message: 'Subscribed.' })
    const wrapper = mountPopup()

    await wrapper.find('input[type="email"]').setValue('shopper@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Thanks for signing up. Use code WELCOME15 for 15% off your first order.')
    expect(wrapper.text()).toContain('WELCOME15')
    expect(wrapper.emitted('subscribed')).toEqual([[]])
    expect(componentMocks.track).toHaveBeenCalledWith('newsletter_popup_success', expect.objectContaining({
      offerCode: 'WELCOME15',
      offerLabel: '15% off',
      trigger: 'delay',
      pagePath: '/collections/gloves',
    }))
  })

  it('copies the fixed coupon code and emits coupon-copy', async () => {
    componentMocks.subscribeNewsletter.mockResolvedValue({ message: 'Subscribed.' })
    const wrapper = mountPopup()

    await wrapper.find('input[type="email"]').setValue('shopper@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    await wrapper.find('button[data-test="newsletter-copy-code"]').trigger('click')

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('WELCOME15')
    expect(wrapper.emitted('coupon-copy')).toEqual([[]])
    expect(componentMocks.track).toHaveBeenCalledWith('newsletter_coupon_copy', expect.objectContaining({
      offerCode: 'WELCOME15',
      offerLabel: '15% off',
      trigger: 'delay',
      pagePath: '/collections/gloves',
    }))
  })

  it('shows an error and does not show the code when subscription fails', async () => {
    componentMocks.subscribeNewsletter.mockRejectedValue(new Error('network failed'))
    const wrapper = mountPopup()

    await wrapper.find('input[type="email"]').setValue('shopper@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('We could not sign you up right now. Please try again.')
    expect(wrapper.text()).not.toContain('WELCOME15')
    expect(wrapper.emitted('subscribed')).toBeUndefined()
    expect(componentMocks.track).toHaveBeenCalledWith('newsletter_popup_error', expect.objectContaining({
      offerCode: 'WELCOME15',
      offerLabel: '15% off',
      trigger: 'delay',
      pagePath: '/collections/gloves',
    }))
  })
})
