// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import RestockModal from '../../../../components/product/RestockModal.vue'

const candidate = { variantId: 'gid://shopify/ProductVariant/7', title: 'Winter Glove', variantTitle: 'Black / M' }
const stubs = {
  UModal: { props: ['open'], template: '<div v-if="open"><slot name="body" /><slot name="footer" /></div>' },
  UButton: { props: ['disabled', 'loading'], template: '<button :disabled="disabled || loading"><slot /></button>' },
}

describe('restock confirmation', () => {
  it('requires an explicit confirmation and reports a real request failure without losing context', async () => {
    const wrapper = mount(RestockModal, { props: { open: true, candidate, error: 'Reminder service is temporarily unavailable' }, global: { stubs } })

    expect(wrapper.text()).toContain('Winter Glove')
    expect(wrapper.text()).toContain('Black / M')
    expect(wrapper.get('[role="alert"]').text()).toContain('Reminder service is temporarily unavailable')
    await wrapper.get('[data-test="confirm-restock"]').trigger('click')

    expect(wrapper.emitted('confirm')).toEqual([[]])
  })

  it('locks dismissal while saving and switches to the confirmed state only after success', async () => {
    const wrapper = mount(RestockModal, { props: { open: true, candidate, busy: true }, global: { stubs } })

    expect(wrapper.get('[data-test="confirm-restock"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-test="close-restock"]').attributes('disabled')).toBeDefined()
    await wrapper.setProps({ busy: false, confirmed: true, status: 'waiting' })
    expect(wrapper.find('[data-test="confirm-restock"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('90')
    await wrapper.get('[data-test="cancel-current-restock"]').trigger('click')
    expect(wrapper.emitted('cancel')).toEqual([[]])
  })

  it.each(['queued', 'failed', 'uncertain', 'unavailable'] as const)('shows %s as an existing reminder state without a success confirmation', (status) => {
    const wrapper = mount(RestockModal, { props: { open: true, candidate, status }, global: { stubs } })

    expect(wrapper.find('[data-test="confirm-restock"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="restock-confirmed"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="restock-existing-status"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="manage-restock"]').exists()).toBe(true)
  })

  it.each(['cancelled', 'notified', 'expired'] as const)('allows confirmation for a previous %s generation', (status) => {
    const wrapper = mount(RestockModal, { props: { open: true, candidate, status }, global: { stubs } })
    expect(wrapper.find('[data-test="confirm-restock"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="cancel-current-restock"]').exists()).toBe(false)
  })
})
