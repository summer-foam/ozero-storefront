// @vitest-environment nuxt
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import ShippingPage from '~~/app/pages/policies/shipping.vue'
import PrivacyPage from '~~/app/pages/policies/privacy.vue'

vi.mock('~~/services/api/shopify-support', () => ({
  getShopifySupportContent: vi.fn().mockResolvedValue({ policy: null }),
}))

describe('policy page async setup', () => {
  it('passes the stable policy model through the real async composables to the rendered page', async () => {
    const wrapper = await mountSuspended(ShippingPage)
    expect(wrapper.find('h1').text()).toBe('Shipping Policy')
    expect(wrapper.text()).toContain('Content is being updated')
    expect(wrapper.find('a[href="https://www.cloudflare.com/turnstile-privacy-policy/"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('keeps the site-owned disclosure available even when Shopify privacy content is unavailable', async () => {
    const wrapper = await mountSuspended(PrivacyPage)
    expect(wrapper.text()).toContain('Content is being updated')
    const link = wrapper.find('main article a[href="https://www.cloudflare.com/turnstile-privacy-policy/"]')
    expect(link.exists()).toBe(true)
    expect(wrapper.text()).toContain('IP address')
    wrapper.unmount()
  })
})
