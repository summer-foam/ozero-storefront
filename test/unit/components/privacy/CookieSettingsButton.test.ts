// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import CookieSettingsButton from '~~/components/privacy/CookieSettingsButton.vue'

const currentRoute = vi.hoisted(() => ({ path: '/', fullPath: '/', hash: '', query: {}, params: {}, matched: [], meta: {} }))
mockNuxtImport('useRoute', () => () => currentRoute)

const privacy = vi.hoisted(() => ({
  initialize: vi.fn(async () => {}),
  getPermissions: vi.fn(() => ({ ready: false, analytics: false, marketing: false, saleOfData: false })),
  subscribe: vi.fn<(listener: { (permissions: { ready: boolean; analytics: boolean; marketing: boolean; saleOfData: boolean }): void }) => () => void>(() => () => {}),
  hasConsent: vi.fn<() => boolean | null>(() => true),
  showPreferences: vi.fn(async () => {}),
  getPreferences: vi.fn<() => Promise<{ analytics: boolean; marketing: boolean; preferences: boolean }>>(),
  savePreferences: vi.fn<() => Promise<void>>(),
  dispose: vi.fn(),
}))

vi.mock('~~/services/analytics/shopify-privacy.client', () => ({
  createShopifyPrivacyController: () => privacy,
}))

const wrappers: ReturnType<typeof mount>[] = []
afterEach(() => { for (const wrapper of wrappers.splice(0)) wrapper.unmount() })

function mountButton() {
  const wrapper = mount(CookieSettingsButton, {
    attachTo: document.body,
    global: { stubs: {
      teleport: true,
      NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      UModal: { name: 'UModal', props: ['open', 'content'], emits: ['update:open'], template: '<div v-if="open"><slot name="body" /><slot name="footer" /></div>' },
      UButton: { props: ['disabled', 'loading'], template: '<button :disabled="disabled || loading"><slot /></button>' },
    } },
  })
  wrappers.push(wrapper)
  return wrapper
}

describe('CookieSettingsButton', () => {
  beforeEach(() => {
    currentRoute.path = '/'
    vi.restoreAllMocks()
    privacy.initialize.mockReset().mockResolvedValue(undefined)
    privacy.hasConsent.mockReset().mockReturnValue(true)
    privacy.getPermissions.mockClear()
    privacy.subscribe.mockClear()
    privacy.showPreferences.mockClear()
    privacy.getPreferences.mockReset().mockResolvedValue({ analytics: true, marketing: false, preferences: false })
    privacy.savePreferences.mockReset().mockResolvedValue(undefined)
  })

  it('opens privacy preferences from a keyboard-accessible button', async () => {
    const wrapper = mountButton()

    await wrapper.get('button').trigger('click')

    expect(wrapper.get('button').text()).toBe('Cookie settings')
    expect(wrapper.get('button').attributes('type')).toBe('button')
    expect(privacy.getPreferences).toHaveBeenCalledOnce()
  })

  it('disables the action while preferences are opening', async () => {
    privacy.getPreferences.mockReturnValue(new Promise(() => {}))
    const wrapper = mountButton()

    await wrapper.get('button').trigger('click')
    await wrapper.get('button').trigger('click')

    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button').attributes('aria-busy')).toBe('true')
    expect(privacy.getPreferences).toHaveBeenCalledOnce()
  })

  it('shows a localized non-blocking error when preferences cannot open', async () => {
    privacy.getPreferences.mockRejectedValue(new Error('privacy unavailable'))
    const wrapper = mountButton()
    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toBe('Unable to open cookie settings. Please try again.')
    expect(wrapper.get('button').exists()).toBe(true)
  })

  it('renders editable saved choices even when the native banner renders nothing', async () => {
    const wrapper = mountButton()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get<HTMLInputElement>('input[name="analytics"]').element.checked).toBe(true)
    expect(wrapper.get<HTMLInputElement>('input[name="marketing"]').element.checked).toBe(false)
    expect(wrapper.get<HTMLInputElement>('input[name="necessary"]').attributes('disabled')).toBeDefined()
    expect(privacy.showPreferences).not.toHaveBeenCalled()
    expect(privacy.savePreferences).not.toHaveBeenCalled()
  })

  it('discards unsaved edits and reads saved choices again when reopened', async () => {
    const wrapper = mountButton()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    await wrapper.get<HTMLInputElement>('input[name="analytics"]').setValue(false)
    await wrapper.get('[data-test="cookie-cancel"]').trigger('click')
    expect(privacy.savePreferences).not.toHaveBeenCalled()
    expect(wrapper.find('input[name="analytics"]').exists()).toBe(false)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get<HTMLInputElement>('input[name="analytics"]').element.checked).toBe(true)
    expect(privacy.getPreferences).toHaveBeenCalledTimes(2)
  })

  it('closes the preferences panel when the privacy policy link is activated without saving the draft', async () => {
    const wrapper = mountButton()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    await wrapper.get<HTMLInputElement>('input[name="analytics"]').setValue(false)

    await wrapper.get('a[href="/policies/privacy"]').trigger('click')

    expect(wrapper.find('input[name="analytics"]').exists()).toBe(false)
    expect(privacy.savePreferences).not.toHaveBeenCalled()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get<HTMLInputElement>('input[name="analytics"]').element.checked).toBe(true)
  })

  it('scrolls to the page top after closing from the policy page, instead of restoring footer focus', async () => {
    currentRoute.path = '/policies/privacy'
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const wrapper = mountButton()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    await wrapper.get('a[href="/policies/privacy"]').trigger('click')
    expect(scroll).not.toHaveBeenCalled()

    const closeFocus = new Event('closeAutoFocus', { cancelable: true })
    wrapper.findComponent({ name: 'UModal' }).props('content')?.onCloseAutoFocus(closeFocus)

    expect(closeFocus.defaultPrevented).toBe(true)
    expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' })
    expect(privacy.savePreferences).not.toHaveBeenCalled()
  })

  it('keeps normal focus restoration when simply closing the policy-page preferences', async () => {
    currentRoute.path = '/policies/privacy'
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const wrapper = mountButton()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-test="cookie-cancel"]').trigger('click')
    const closeFocus = new Event('closeAutoFocus', { cancelable: true })
    wrapper.findComponent({ name: 'UModal' }).props('content')?.onCloseAutoFocus(closeFocus)
    expect(closeFocus.defaultPrevented).toBe(false)
    expect(scroll).not.toHaveBeenCalled()
  })

  it('keeps failed edits visible for retry and closes only after a successful save', async () => {
    const wrapper = mountButton()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    await wrapper.get<HTMLInputElement>('input[name="analytics"]').setValue(false)
    await wrapper.get<HTMLInputElement>('input[name="preferences"]').setValue(true)
    privacy.savePreferences.mockRejectedValueOnce(new Error('unavailable'))
    await wrapper.get('[data-test="cookie-save"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Unable to save cookie settings. Please try again.')
    expect(wrapper.get<HTMLInputElement>('input[name="preferences"]').element.checked).toBe(true)
    let finish!: () => void
    privacy.savePreferences.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    await wrapper.get('[data-test="cookie-save"]').trigger('click')
    expect(wrapper.get('[data-test="cookie-save"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-test="cookie-cancel"]').attributes('disabled')).toBeDefined()
    expect(privacy.savePreferences).toHaveBeenLastCalledWith({ analytics: false, preferences: true, marketing: false })
    finish()
    await flushPromises()
    expect(wrapper.find('input[name="analytics"]').exists()).toBe(false)
  })

})

describe('First-visit Cookie banner', () => {
  beforeEach(() => {
    privacy.initialize.mockReset().mockResolvedValue(undefined)
    privacy.hasConsent.mockReset().mockReturnValue(false)
    privacy.subscribe.mockReset().mockReturnValue(() => {})
    privacy.getPreferences.mockReset().mockResolvedValue({ analytics: true, marketing: true, preferences: true })
    privacy.savePreferences.mockReset().mockResolvedValue(undefined)
  })

  it('automatically shows actions without writing a choice', async () => {
    const wrapper = mountButton()
    await flushPromises()
    expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(true)
    expect(wrapper.get('[data-test="cookie-accept"]').text()).toBe('Accept all')
    expect(wrapper.get('[data-test="cookie-reject"]').text()).toBe('Opt out of optional cookies')
    expect(privacy.savePreferences).not.toHaveBeenCalled()
  })

  it('explains the regional default and where to change choices', async () => {
    const wrapper = mountButton()
    await flushPromises()

    const description = wrapper.get('[data-test="cookie-banner"] p').text()
    expect(description).toContain('on by default')
    expect(description).toContain('Cookie settings')
  })

  it('does not flash a banner while checking a returning visitor', async () => {
    let finish!: () => void
    privacy.initialize.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    privacy.hasConsent.mockReturnValue(true)
    const wrapper = mountButton()
    expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(false)
    finish()
    await flushPromises()
    expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(false)
  })

  it.each([['accept', true], ['reject', false]] as const)('saves %s and hides only after confirmation', async (action, value) => {
    let finish!: () => void
    privacy.savePreferences.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    const wrapper = mountButton()
    await flushPromises()
    await wrapper.get('[data-test="cookie-' + action + '"]').trigger('click')
    expect(wrapper.get('[data-test="cookie-accept"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-test="cookie-banner"]').exists()).toBe(true)
    expect(privacy.savePreferences).toHaveBeenCalledWith({ analytics: value, marketing: value, preferences: value })
    finish()
    await flushPromises()
    expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(false)
  })

  it('restores the banner when customization is canceled without saving', async () => {
    const wrapper = mountButton()
    await flushPromises()
    await wrapper.get('[data-test="cookie-customize"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="cookie-banner"]').isVisible()).toBe(false)
    expect(wrapper.find('input[name="analytics"]').exists()).toBe(true)
    await wrapper.get('[data-test="cookie-cancel"]').trigger('click')
    expect(wrapper.get('[data-test="cookie-banner"]').isVisible()).toBe(true)
    expect(privacy.savePreferences).not.toHaveBeenCalled()
  })

  it('restores the banner when the modal is dismissed without saving', async () => {
    const wrapper = mountButton()
    await flushPromises()
    await wrapper.get('[data-test="cookie-customize"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="cookie-banner"]').isVisible()).toBe(false)

    wrapper.getComponent({ name: 'UModal' }).vm.$emit('update:open', false)
    await flushPromises()

    expect(wrapper.find('input[name="analytics"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="cookie-banner"]').isVisible()).toBe(true)
    expect(privacy.savePreferences).not.toHaveBeenCalled()
  })

  it('hides the banner after saving custom preferences', async () => {
    const wrapper = mountButton()
    await flushPromises()
    await wrapper.get('[data-test="cookie-customize"]').trigger('click')
    await flushPromises()
    await wrapper.get('input[name="analytics"]').setValue(false)
    await wrapper.get('[data-test="cookie-save"]').trigger('click')
    await flushPromises()
    expect(privacy.savePreferences).toHaveBeenCalledWith({ analytics: false, marketing: true, preferences: true })
    expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(false)
  })

  it('saves the default choices and hides the banner when customization is unchanged', async () => {
    const wrapper = mountButton()
    await flushPromises()
    await wrapper.get('[data-test="cookie-customize"]').trigger('click')
    await flushPromises()
    for (const category of ['analytics', 'marketing', 'preferences']) {
      expect(wrapper.get<HTMLInputElement>(`input[name="${category}"]`).element.checked).toBe(true)
    }
    await wrapper.get('[data-test="cookie-save"]').trigger('click')
    await flushPromises()

    expect(privacy.savePreferences).toHaveBeenCalledWith({ analytics: true, marketing: true, preferences: true })
    expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(false)
  })

  it('keeps a failed save retryable and does not dismiss the prompt', async () => {
    privacy.savePreferences.mockRejectedValueOnce(new Error('network unavailable'))
    const wrapper = mountButton()
    await flushPromises()
    await wrapper.get('[data-test="cookie-reject"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="cookie-banner"] [role="alert"]').text()).toContain('Unable to save')
    expect(wrapper.get('[data-test="cookie-reject"]').attributes('disabled')).toBeUndefined()
    await wrapper.get('[data-test="cookie-reject"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(false)
  })

  it('offers retryable actions if SDK initialization fails', async () => {
    privacy.initialize.mockRejectedValueOnce(new Error('blocked'))
    privacy.hasConsent.mockReturnValue(null)
    const wrapper = mountButton()
    await flushPromises()
    expect(wrapper.get('[data-test="cookie-banner"]').exists()).toBe(true)
    await wrapper.get('[data-test="cookie-customize"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('input[name="analytics"]').exists()).toBe(true)
  })

  it('rechecks Shopify rather than a persistent UI dismissal flag after cookies are cleared', async () => {
    privacy.hasConsent.mockReturnValue(true)
    const returning = mountButton()
    await flushPromises()
    expect(returning.find('[data-test="cookie-banner"]').exists()).toBe(false)
    returning.unmount()
    privacy.hasConsent.mockReturnValue(false)
    const fresh = mountButton()
    await flushPromises()
    expect(fresh.find('[data-test="cookie-banner"]').exists()).toBe(true)
  })

  it('updates the prompt when another consent consumer publishes a change', async () => {
    let notify!: (permissions: { ready: boolean; analytics: boolean; marketing: boolean; saleOfData: boolean }) => void
    privacy.subscribe.mockImplementationOnce(listener => { notify = listener; return () => {} })
    const wrapper = mountButton()
    await flushPromises()
    privacy.hasConsent.mockReturnValue(true)
    notify({ ready: true, analytics: false, marketing: false, saleOfData: false })
    await flushPromises()
    expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(false)
  })

  it('does not update an unmounted view after initialization completes', async () => {
    let finish!: () => void
    privacy.initialize.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    const wrapper = mountButton()
    wrapper.unmount()
    privacy.hasConsent.mockClear()
    finish()
    await flushPromises()
    expect(privacy.hasConsent).not.toHaveBeenCalled()
  })
})
