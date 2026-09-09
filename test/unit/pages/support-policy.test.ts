// @vitest-environment nuxt
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import ShippingPage from '~~/app/pages/policies/shipping.vue'

vi.mock('~~/services/api/shopify-support', () => ({
  getShopifySupportContent: vi.fn().mockResolvedValue({ policy: null }),
}))

describe('policy page async setup', () => {
  it('passes the stable policy model through the real async composables to the rendered page', async () => {
    const wrapper = await mountSuspended(ShippingPage)
    expect(wrapper.find('h1').text()).toBe('Shipping Policy')
    expect(wrapper.text()).toContain('Content is being updated')
    wrapper.unmount()
  })
})
