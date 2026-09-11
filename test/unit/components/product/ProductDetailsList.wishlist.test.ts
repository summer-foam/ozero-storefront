// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ProductDetailsList from '~~/components/product/ProductDetailsList.vue'
import { ProductDetailsNavKey } from '~~/composables/useProductDetailsNav'

describe('PDP saving without feature data', () => {
  it('always renders the save control, emits actions, and reflects saved/busy states', async () => {
    const wrapper = mount(ProductDetailsList, { props: { features: [], saved: false, saveBusy: false }, global: { stubs: { UIcon: true, NuxtLink: true }, provide: { [ProductDetailsNavKey as symbol]: { open() {} } } } })
    expect(wrapper.find('button').exists()).toBe(true)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('save')).toHaveLength(1)
    await wrapper.setProps({ saved: true, saveBusy: true })
    expect(wrapper.get('button').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})
