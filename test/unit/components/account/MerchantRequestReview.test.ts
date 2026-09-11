// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import MerchantRequestReview from '~~/components/account/MerchantRequestReview.vue'
import type { OrderRequest } from '~~/types/customer-order'

const request = (status: OrderRequest['status'] = 'pending'): OrderRequest => ({ id: 'request-1', orderId: 'gid://shopify/Order/7', action: 'refund', status, payload: { action: 'refund', requestId: 'request-1', reason: 'Damaged glove', lines: [{ lineItemId: 'gid://shopify/LineItem/8', quantity: 1 }] }, createdAt: '2026-09-10T00:00:00Z', updatedAt: '2026-09-10T00:00:00Z', adminUrl: 'https://admin.shopify.com/store/ozero/orders/7' })
const stubs = { UButton: { props: ['disabled', 'loading', 'to', 'target'], template: '<a v-if="to" :href="to" :target="target"><slot /></a><button v-else :disabled="disabled || loading"><slot /></button>' } }
const view = (status: OrderRequest['status'] = 'pending') => mount(MerchantRequestReview, { props: { request: request(status), busy: false, blocked: false, locale: 'en' }, global: { stubs } })
describe('merchant decision review', () => {
  it('shows customer intent and requires explicit confirmation before approval', async () => {
    const wrapper = view()
    expect(wrapper.text()).toContain('Damaged glove')
    expect(wrapper.find('a[target="_blank"]').attributes('href')).toContain('/orders/7')
    await wrapper.get('[data-test="review-approve"]').trigger('click')
    expect(wrapper.emitted('decision')).toBeUndefined()
    await wrapper.get('[data-test="confirm-decision"]').trigger('submit')
    expect(wrapper.emitted('decision')?.[0]?.[0]).toEqual({ decision: 'approve', reason: '' })
  })
  it('provides reconciliation instead of approve/reject for uncertain outcomes', async () => {
    const wrapper = view('uncertain')
    expect(wrapper.find('[data-test="review-approve"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="review-reject"]').exists()).toBe(false)
    await wrapper.get('[data-test="reconcile"]').trigger('click')
    expect(wrapper.emitted('decision')?.[0]?.[0]).toEqual({ decision: 'reconcile' })
  })
  it('rechecks status and busy state when a confirmation is submitted', async () => {
    const wrapper = view()
    await wrapper.get('[data-test="review-approve"]').trigger('click')
    await wrapper.setProps({ busy: true })
    await wrapper.get('[data-test="confirm-decision"]').trigger('submit')
    expect(wrapper.emitted('decision')).toBeUndefined()
    await wrapper.setProps({ busy: false, request: request('completed') })
    if (wrapper.find('[data-test="confirm-decision"]').exists()) await wrapper.get('[data-test="confirm-decision"]').trigger('submit')
    expect(wrapper.emitted('decision')).toBeUndefined()
  })
  it('does not render a supplied unsafe admin URL', async () => {
    const wrapper = view()
    await wrapper.setProps({ request: { ...request(), adminUrl: 'javascript:alert(1)' } })
    expect(wrapper.find('a').exists()).toBe(false)
  })
  it('supports the configured shop native order URL returned by the backend', async () => {
    const wrapper = view()
    await wrapper.setProps({ request: { ...request(), adminUrl: 'https://ozero.myshopify.com/admin/orders/7' } })
    expect(wrapper.get('a').attributes('href')).toBe('https://ozero.myshopify.com/admin/orders/7')
  })
})
