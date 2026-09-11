// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CookieSettingsButton from '~~/components/privacy/CookieSettingsButton.vue'

const privacy = vi.hoisted(() => ({
  initialize: vi.fn(async () => {}),
  getPermissions: vi.fn(() => ({ ready: false, analytics: false, marketing: false, saleOfData: false })),
  subscribe: vi.fn(() => () => {}),
  showPreferences: vi.fn<() => Promise<void>>(),
  dispose: vi.fn(),
}))

vi.mock('~~/services/analytics/shopify-privacy.client', () => ({
  createShopifyPrivacyController: () => privacy,
}))

function mountButton() {
  return mount(CookieSettingsButton)
}

describe('CookieSettingsButton', () => {
  beforeEach(() => {
    privacy.getPermissions.mockClear()
    privacy.subscribe.mockClear()
    privacy.showPreferences.mockReset().mockResolvedValue(undefined)
  })

  it('opens privacy preferences from a keyboard-accessible button', async () => {
    const wrapper = mountButton()

    await wrapper.get('button').trigger('click')

    expect(wrapper.get('button').text()).toBe('Cookie settings')
    expect(wrapper.get('button').attributes('type')).toBe('button')
    expect(privacy.showPreferences).toHaveBeenCalledOnce()
  })

  it('disables the action while preferences are opening', async () => {
    privacy.showPreferences.mockReturnValue(new Promise(() => {}))
    const wrapper = mountButton()

    await wrapper.get('button').trigger('click')
    await wrapper.get('button').trigger('click')

    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button').attributes('aria-busy')).toBe('true')
    expect(privacy.showPreferences).toHaveBeenCalledOnce()
  })

  it('shows a localized non-blocking error when preferences cannot open', async () => {
    privacy.showPreferences.mockRejectedValue(new Error('banner unavailable'))
    const wrapper = mountButton()
    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toBe('Unable to open cookie settings. Please try again.')
    expect(wrapper.get('button').exists()).toBe(true)
  })
})
