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
  subscribe: vi.fn(() => () => {}),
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
    global: { stubs: {
      NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      UModal: { name: 'UModal', props: ['open', 'content'], template: '<div v-if="open"><slot name="body" /><slot name="footer" /></div>' },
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
