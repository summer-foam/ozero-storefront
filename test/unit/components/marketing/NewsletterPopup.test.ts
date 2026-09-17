// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NewsletterPopup from '~~/components/marketing/NewsletterPopup.vue'

const componentMocks = vi.hoisted(() => ({
  subscribeNewsletter: vi.fn(),
  track: vi.fn(),
  runtime: {
    public: { newsletterCaptchaProvider: 'none', turnstileInvisibleSiteKey: '', 'seo-utils': {} },
    app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' },
  },
}))

mockNuxtImport('useRuntimeConfig', () => () => componentMocks.runtime)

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

const challengeInstances: Array<{ props: Record<string, unknown>; execute: ReturnType<typeof vi.fn>; reset: ReturnType<typeof vi.fn> }> = []
const TurnstileChallenge = defineComponent({
  name: 'TurnstileChallenge',
  props: ['siteKey', 'action', 'mode'],
  setup(props, { expose }) {
    const instance = {
      props,
      execute: vi.fn().mockResolvedValue('newsletter-token'),
      reset: vi.fn(),
    }
    challengeInstances.push(instance)
    expose({ execute: instance.execute, reset: instance.reset })
    return () => h('div', { 'data-test': 'turnstile-challenge' })
  },
})

function mountPopup() {
  return mount(NewsletterPopup, {
    props: {
      modelValue: true,
      trigger: 'delay',
    },
    global: { stubs: { ...stubs, TurnstileChallenge } },
  })
}

describe('NewsletterPopup', () => {
  beforeEach(async () => {
    componentMocks.subscribeNewsletter.mockReset()
    componentMocks.track.mockReset()
    componentMocks.runtime.public.newsletterCaptchaProvider = 'none'
    componentMocks.runtime.public.turnstileInvisibleSiteKey = ''
    challengeInstances.length = 0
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
    expect(componentMocks.track).not.toHaveBeenCalled()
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
    expect(componentMocks.track).not.toHaveBeenCalled()
  })

  it('disables the submit action while a valid subscription is pending', async () => {
    componentMocks.subscribeNewsletter.mockReturnValue(new Promise(() => {}))
    const wrapper = mountPopup()

    await wrapper.find('input[type="email"]').setValue(' shopper@example.com ')
    await wrapper.find('form').trigger('submit')

    const submit = wrapper.find('button[type="submit"]')
    expect(submit.attributes('disabled')).toBeDefined()
    expect(componentMocks.subscribeNewsletter).toHaveBeenCalledWith('shopper@example.com')
    expect(componentMocks.track).toHaveBeenCalledExactlyOnceWith('newsletter_popup_submit', {
      offerCode: 'WELCOME15',
      offerLabel: '15% off',
      trigger: 'delay',
    })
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
    expect(componentMocks.track).toHaveBeenCalledWith('newsletter_popup_success', {
      offerCode: 'WELCOME15',
      offerLabel: '15% off',
      trigger: 'delay',
    })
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
    expect(componentMocks.track).toHaveBeenCalledWith('newsletter_coupon_copy', {
      offerCode: 'WELCOME15',
      offerLabel: '15% off',
      trigger: 'delay',
    })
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
    expect(componentMocks.track).toHaveBeenCalledWith('newsletter_popup_error', {
      offerCode: 'WELCOME15',
      offerLabel: '15% off',
      trigger: 'delay',
    })
    expect(componentMocks.track.mock.calls.map(call => call[0])).toEqual(['newsletter_popup_submit', 'newsletter_popup_error'])
  })

  it('owns an Invisible newsletter widget and resets it after the token-backed POST', async () => {
    componentMocks.runtime.public.newsletterCaptchaProvider = 'turnstile'
    componentMocks.runtime.public.turnstileInvisibleSiteKey = 'public-invisible-key'
    componentMocks.subscribeNewsletter.mockResolvedValue({ message: 'Subscribed.' })
    const wrapper = mountPopup()

    expect(challengeInstances).toHaveLength(1)
    expect(challengeInstances[0]!.props).toMatchObject({
      siteKey: 'public-invisible-key',
      action: 'newsletter',
      mode: 'invisible',
    })

    await wrapper.find('input[type="email"]').setValue('shopper@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(challengeInstances[0]!.execute).toHaveBeenCalledOnce()
    expect(componentMocks.subscribeNewsletter).toHaveBeenCalledExactlyOnceWith('shopper@example.com', 'newsletter-token')
    expect(challengeInstances[0]!.reset).toHaveBeenCalledOnce()
    expect(componentMocks.track.mock.calls.flat()).not.toContain('newsletter-token')
  })

  it('announces a challenge failure, resets it, and permits a fresh retry', async () => {
    componentMocks.runtime.public.newsletterCaptchaProvider = 'turnstile'
    componentMocks.runtime.public.turnstileInvisibleSiteKey = 'public-invisible-key'
    componentMocks.subscribeNewsletter.mockResolvedValue({ message: 'Subscribed.' })
    const wrapper = mountPopup()
    challengeInstances[0]!.execute
      .mockRejectedValueOnce(new Error('challenge unavailable'))
      .mockResolvedValueOnce('fresh-newsletter-token')

    await wrapper.find('input[type="email"]').setValue('shopper@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Please try again')
    expect(componentMocks.subscribeNewsletter).not.toHaveBeenCalled()
    expect(challengeInstances[0]!.reset).toHaveBeenCalledOnce()

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(componentMocks.subscribeNewsletter).toHaveBeenCalledExactlyOnceWith('shopper@example.com', 'fresh-newsletter-token')
    expect(challengeInstances[0]!.execute).toHaveBeenCalledTimes(2)
    expect(challengeInstances[0]!.reset).toHaveBeenCalledTimes(2)
  })

  it('fails closed with an accessible retryable error for an unknown provider', async () => {
    componentMocks.runtime.public.newsletterCaptchaProvider = 'unknown'
    const wrapper = mountPopup()

    await wrapper.find('input[type="email"]').setValue('shopper@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(challengeInstances).toHaveLength(0)
    expect(componentMocks.subscribeNewsletter).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toContain('Please try again')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })
})
