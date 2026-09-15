// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import RestockSubscriptions from '../../../../components/account/RestockSubscriptions.vue'

const item = {
  id: 'restock-1', variantId: 'gid://shopify/ProductVariant/7', productId: 'gid://shopify/Product/1',
  title: 'Winter Glove', variantTitle: 'Black / M', image: '/glove.jpg',
  productUrl: '/product/winter-glove?variant=gid://shopify/ProductVariant/7', locale: 'en' as const,
  country: 'US', status: 'waiting' as const, createdAt: Date.UTC(2026, 8, 14), expiresAt: Date.UTC(2026, 11, 13),
}
const stubs = {
  NuxtImg: { props: ['src', 'alt'], template: '<img :src="src" :alt="alt">' },
  NuxtLinkLocale: { props: ['to'], template: '<a :href="to"><slot /></a>' },
  UButton: { props: ['disabled', 'loading'], template: '<button :disabled="disabled || loading"><slot /></button>' },
}

describe('account restock subscriptions', () => {
  it('links to the exact variant and allows an active reminder to be cancelled', async () => {
    const wrapper = mount(RestockSubscriptions, { props: { subscriptions: [item] }, global: { stubs } })

    expect(wrapper.get('a').attributes('href')).toBe(item.productUrl)
    expect(wrapper.text()).toContain('Black / M')
    await wrapper.get('[data-test="cancel-restock"]').trigger('click')
    expect(wrapper.emitted('cancel')).toEqual([[item.id]])
  })

  it('shows loading, empty, and retryable error states without stale entries', async () => {
    const wrapper = mount(RestockSubscriptions, { props: { subscriptions: [item], loading: true }, global: { stubs } })
    expect(wrapper.find('article').exists()).toBe(false)
    await wrapper.setProps({ loading: false, subscriptions: [], error: 'Could not load reminders' })
    expect(wrapper.get('[role="alert"]').text()).toContain('Could not load reminders')
    await wrapper.get('[data-test="retry-restock"]').trigger('click')
    expect(wrapper.emitted('retry')).toEqual([[]])
    await wrapper.setProps({ error: '' })
    expect(wrapper.find('[data-test="restock-empty"]').exists()).toBe(true)
  })
})
