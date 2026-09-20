// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import ShopifyLoginPanel from '~~/components/auth/ShopifyLoginPanel.vue'

describe('Shopify email entry', () => {
  it('emits the trimmed email and default persistence, and blocks resubmission while redirecting', async () => {
    const wrapper = mount(ShopifyLoginPanel, { global: { stubs: { UButton: { template: '<button><slot /></button>' }, NuxtLinkLocale: true } } })
    const email = wrapper.get('input[type="email"]')
    expect(email.attributes('required')).toBeDefined()
    expect(wrapper.find('input[type="password"]').exists()).toBe(false)
    await email.setValue(' Shopper+saved@example.com ')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('continue')).toEqual([['Shopper+saved@example.com', false]])
    await wrapper.setProps({ busy: true })
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('continue')).toHaveLength(1)
    await wrapper.setProps({ busy: false, failed: true })
    expect(wrapper.get('[role="alert"]').exists()).toBe(true)
    expect((email.element as HTMLInputElement).value.trim()).toBe('Shopper+saved@example.com')
    wrapper.unmount()
  })

  it('owns an Invisible login widget and exposes its per-attempt lifecycle', async () => {
    const execute = vi.fn().mockResolvedValue('login-token')
    const reset = vi.fn()
    const TurnstileChallenge = defineComponent({
      name: 'TurnstileChallenge',
      props: ['siteKey', 'action', 'mode'],
      setup(props, { expose }) {
        expose({ execute, reset })
        return () => h('div', { 'data-test': 'turnstile', 'data-action': props.action, 'data-mode': props.mode, 'data-site-key': props.siteKey })
      },
    })
    const wrapper = mount(ShopifyLoginPanel, {
      props: { captchaProvider: 'turnstile', turnstileSiteKey: 'public-invisible-key' },
      global: { stubs: { UButton: { template: '<button><slot /></button>' }, NuxtLinkLocale: true, TurnstileChallenge } },
    })

    expect(wrapper.get('[data-test="turnstile"]').attributes()).toMatchObject({
      'data-action': 'login',
      'data-mode': 'invisible',
      'data-site-key': 'public-invisible-key',
    })
    await expect((wrapper.vm as unknown as { executeChallenge: () => Promise<string> }).executeChallenge()).resolves.toBe('login-token')
    ;(wrapper.vm as unknown as { resetChallenge: () => void }).resetChallenge()
    expect(execute).toHaveBeenCalledOnce()
    expect(reset).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('renders no widget for provider none', () => {
    const wrapper = mount(ShopifyLoginPanel, {
      props: { captchaProvider: 'none', turnstileSiteKey: 'unused' },
      global: { stubs: { UButton: { template: '<button><slot /></button>' }, NuxtLinkLocale: true, TurnstileChallenge: true } },
    })

    expect(wrapper.findComponent({ name: 'TurnstileChallenge' }).exists()).toBe(false)
    wrapper.unmount()
  })
  it('starts unchecked, retains the choice on failure, and submits both remember states', async () => {
    const wrapper = mount(ShopifyLoginPanel, { global: { stubs: { UButton: { template: '<button><slot /></button>' }, NuxtLinkLocale: true } } })
    const checkbox = wrapper.get('[role="checkbox"]')
    expect(checkbox.attributes('aria-checked')).toBe('false')
    await wrapper.get('input[type="email"]').setValue('buyer@example.com')
    await checkbox.trigger('click')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('continue')?.[0]).toEqual(['buyer@example.com', true])
    await wrapper.setProps({ busy: true })
    expect(checkbox.attributes('disabled')).toBeDefined()
    await wrapper.setProps({ busy: false, failed: true })
    expect(checkbox.attributes('aria-checked')).toBe('true')
    await checkbox.trigger('click')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('continue')?.[1]).toEqual(['buyer@example.com', false])
    wrapper.unmount()
  })

})
