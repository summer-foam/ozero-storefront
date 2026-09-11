// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ShopifyLoginPanel from '~~/components/auth/ShopifyLoginPanel.vue'

describe('Shopify email entry', () => {
  it('collects only email, emits the trimmed address, and blocks resubmission while redirecting', async () => {
    const wrapper = mount(ShopifyLoginPanel, { global: { stubs: { UButton: { template: '<button><slot /></button>' }, NuxtLinkLocale: true } } })
    const email = wrapper.get('input[type="email"]')
    expect(email.attributes('required')).toBeDefined()
    expect(wrapper.find('input[type="password"]').exists()).toBe(false)
    await email.setValue(' Shopper+saved@example.com ')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('continue')).toEqual([['Shopper+saved@example.com']])
    await wrapper.setProps({ busy: true })
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('continue')).toHaveLength(1)
    await wrapper.setProps({ busy: false, failed: true })
    expect(wrapper.get('[role="alert"]').exists()).toBe(true)
    expect((email.element as HTMLInputElement).value.trim()).toBe('Shopper+saved@example.com')
    wrapper.unmount()
  })
})
