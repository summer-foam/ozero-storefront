// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AppFooter from '~~/components/layout/AppFooter.vue'

const api = vi.hoisted(() => ({
  subscribeNewsletter: vi.fn(),
  runtime: {
    public: { newsletterCaptchaProvider: 'none', turnstileInvisibleSiteKey: '', 'seo-utils': {} },
    app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' },
  },
}))
vi.mock('~~/services/api/newsletter', () => api)
mockNuxtImport('useRuntimeConfig', () => () => api.runtime)

const challengeInstances: Array<{ props: Record<string, unknown>; execute: ReturnType<typeof vi.fn>; reset: ReturnType<typeof vi.fn> }> = []
const TurnstileChallenge = defineComponent({
  name: 'TurnstileChallenge',
  props: ['siteKey', 'action', 'mode'],
  setup(props, { expose }) {
    const instance = { props, execute: vi.fn().mockResolvedValue('footer-token'), reset: vi.fn() }
    challengeInstances.push(instance)
    expose({ execute: instance.execute, reset: instance.reset })
    return () => h('div', { 'data-test': 'turnstile-challenge' })
  },
})

const wrappers: ReturnType<typeof mount>[] = []
function renderFooter() {
  const wrapper = mount(AppFooter, {
    props: { groups: ['Shop', 'Help'].map(title => ({
      id: title.toLowerCase(), title,
      links: [{ id: title, label: `${title} link`, to: '/contact', external: false, children: [], accent: false }],
    })) },
    global: { stubs: { NuxtImg: true, RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, UIcon: true, CookieSettingsButton: true, TurnstileChallenge } },
  })
  wrappers.push(wrapper)
  return wrapper
}

beforeEach(() => {
  api.subscribeNewsletter.mockReset()
  api.runtime.public.newsletterCaptchaProvider = 'none'
  api.runtime.public.turnstileInvisibleSiteKey = ''
  challengeInstances.length = 0
})
afterEach(() => wrappers.splice(0).forEach(wrapper => wrapper.unmount()))

describe('footer interactions', () => {
  it('prevents empty or invalid email submission', async () => {
    const wrapper = renderFooter()
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await wrapper.get('input[type="email"]').setValue('invalid')
    await wrapper.get('input[type="email"]').trigger('blur')
    expect(wrapper.get('input[type="email"]').attributes('aria-invalid')).toBe('true')
    await wrapper.get('form').trigger('submit')
    expect(api.subscribeNewsletter).not.toHaveBeenCalled()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('sends a trimmed email once and only reports success after the response', async () => {
    let complete!: (value: { message: string }) => void
    api.subscribeNewsletter.mockImplementation(() => new Promise(resolve => { complete = resolve }))
    const wrapper = renderFooter()
    await wrapper.get('input[type="email"]').setValue(' shopper@example.com ')
    await wrapper.get('form').trigger('submit')
    await wrapper.get('form').trigger('submit')
    expect(api.subscribeNewsletter).toHaveBeenCalledExactlyOnceWith('shopper@example.com')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.emitted('subscribed')).toBeUndefined()
    complete({ message: 'Subscribed.' })
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toContain('Thanks')
    expect(wrapper.emitted('subscribed')).toEqual([[]])
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('keeps the email and permits retry after failure', async () => {
    api.subscribeNewsletter.mockRejectedValueOnce(new Error('unavailable'))
    const wrapper = renderFooter()
    await wrapper.get('input[type="email"]').setValue('shopper@example.com')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('try again')
    expect(wrapper.emitted('subscribed')).toBeUndefined()
    expect((wrapper.get('input').element as HTMLInputElement).value).toBe('shopper@example.com')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
    api.subscribeNewsletter.mockResolvedValueOnce({ message: 'Subscribed.' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.emitted('subscribed')).toEqual([[]])
  })

  it('allows independent disclosure of multiple navigation groups', async () => {
    const wrapper = renderFooter()
    const toggles = wrapper.findAll('button[aria-controls]')
    expect(toggles).toHaveLength(2)
    for (const toggle of toggles) {
      expect(toggle.attributes('aria-expanded')).toBe('false')
      expect(wrapper.find(`[id="${toggle.attributes('aria-controls')}"]`).exists()).toBe(true)
      await toggle.trigger('click')
    }
    expect(toggles.map(toggle => toggle.attributes('aria-expanded'))).toEqual(['true', 'true'])
    await toggles[0]!.trigger('click')
    expect(toggles.map(toggle => toggle.attributes('aria-expanded'))).toEqual(['false', 'true'])
  })

  it('owns its Invisible newsletter widget and resets after every request attempt', async () => {
    api.runtime.public.newsletterCaptchaProvider = 'turnstile'
    api.runtime.public.turnstileInvisibleSiteKey = 'public-invisible-key'
    api.subscribeNewsletter.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValueOnce({ message: 'Subscribed.' })
    const wrapper = renderFooter()

    expect(challengeInstances).toHaveLength(1)
    expect(challengeInstances[0]!.props).toMatchObject({ siteKey: 'public-invisible-key', action: 'newsletter', mode: 'invisible' })

    await wrapper.get('input[type="email"]').setValue('shopper@example.com')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(challengeInstances[0]!.execute).toHaveBeenCalledTimes(2)
    expect(api.subscribeNewsletter.mock.calls).toEqual([
      ['shopper@example.com', 'footer-token'],
      ['shopper@example.com', 'footer-token'],
    ])
    expect(challengeInstances[0]!.reset).toHaveBeenCalledTimes(2)
  })

  it('renders no widget for provider none and keeps the existing request contract', async () => {
    api.subscribeNewsletter.mockResolvedValue({ message: 'Subscribed.' })
    const wrapper = renderFooter()

    await wrapper.get('input[type="email"]').setValue('shopper@example.com')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(challengeInstances).toHaveLength(0)
    expect(api.subscribeNewsletter).toHaveBeenCalledExactlyOnceWith('shopper@example.com')
  })
})
