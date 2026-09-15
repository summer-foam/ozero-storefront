// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BrowsingHistoryList from '../../../../components/account/BrowsingHistoryList.vue'

const stubs = { UButton: { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' }, ProductCard: true }
describe('member history list controls', () => {
  it('keeps unavailable products removable and confirms a clear-all action', async () => {
    const wrapper = mount(BrowsingHistoryList, { props: { items: [{ productId: 'gid://shopify/Product/1', visitedAt: 100, product: null }] }, global: { stubs } })
    await wrapper.get('[data-test="remove-history"]').trigger('click')
    expect(wrapper.emitted('remove')).toEqual([['gid://shopify/Product/1']])
    await wrapper.get('[data-test="clear-history"]').trigger('click')
    expect(wrapper.emitted('clear')).toBeUndefined()
    await wrapper.get('[data-test="confirm-clear-history"]').trigger('click')
    expect(wrapper.emitted('clear')).toEqual([[]])
  })
  it('prevents another change while a write is pending and shows an empty state', async () => {
    const wrapper = mount(BrowsingHistoryList, { props: { busy: true, items: [{ productId: 'gid://shopify/Product/1', visitedAt: 100, product: null }] }, global: { stubs } })
    expect(wrapper.get('[data-test="remove-history"]').attributes('disabled')).toBeDefined()
    await wrapper.setProps({ busy: false, items: [] })
    expect(wrapper.find('[data-test="history-empty"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="clear-history"]').exists()).toBe(false)
  })
})
