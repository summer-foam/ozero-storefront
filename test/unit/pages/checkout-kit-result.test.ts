// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CheckoutComplete from '~~/app/pages/checkout/complete.vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'

const { runtime } = vi.hoisted(() => ({
  runtime: { public: { checkoutKitDebug: false, 'seo-utils': { canonicalQueryWhitelist: [] } }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } },
}))
mockNuxtImport('useRuntimeConfig', () => () => runtime)

const stubs = { UButton: { props: ['to'], template: '<a :href="to"><slot /></a>' }, UIcon: true }
beforeEach(() => {
  runtime.public.checkoutKitDebug = false
  useState('checkout-kit-receipt').value = null
  useState('checkout-kit-trace').value = ['ec.complete']
})
describe('Kit completion page', () => {
  it('hides integration events on the customer acknowledgement page', () => {
    const page = mount(CheckoutComplete, { global: { stubs, mocks: { $t: (key: string) => key } } })
    expect(page.find('details').exists()).toBe(false)
    expect(page.text()).not.toContain('ec.complete')
  })
  it('shows events only when checkout debugging is explicitly enabled', () => {
    runtime.public.checkoutKitDebug = true
    const page = mount(CheckoutComplete, { global: { stubs, mocks: { $t: (key: string) => key } } })
    expect(page.find('details').exists()).toBe(true)
    expect(page.text()).toContain('ec.complete')
  })
  it('does not infer completion or payment from URL parameters', async () => {
    await useRouter().push('/checkout/complete?status=paid&order=FORGED')
    const page = mount(CheckoutComplete, { global: { stubs, mocks: { $t: (key: string) => key } } })
    expect(page.text()).toContain('commerce.checkoutKit.noReceipt')
    expect(page.text()).not.toContain('FORGED')
    expect(page.text()).not.toContain('commerce.checkoutKit.thanks')
  })
  it('shows the client acknowledgement with a separate payment-status explanation', () => {
    useState('checkout-kit-receipt').value = { label: '#1001', orderUrl: 'https://store.myshopify.com/orders/1' }
    const page = mount(CheckoutComplete, { global: { stubs, mocks: { $t: (key: string) => key } } })
    expect(page.text()).toContain('commerce.checkoutKit.thanks')
    expect(page.text()).toContain('commerce.checkoutKit.paymentNote')
    expect(page.text()).toContain('#1001')
    expect(page.find('a[href="/orders/track"]').exists()).toBe(true)
    expect(page.find('a[href="https://store.myshopify.com/orders/1"]').exists()).toBe(false)
  })
})
