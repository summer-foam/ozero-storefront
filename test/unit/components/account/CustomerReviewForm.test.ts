// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CustomerReviewForm from '../../../../components/account/CustomerReviewForm.vue'

const products = [{ lineItemId: 'line-1', productId: 'gid://shopify/Product/1', title: 'Gloves', variantTitle: 'Black / M', image: '' }]
describe('purchased product review form', () => {
  it('requires a selected purchase and body, then emits only review fields', async () => {
    const wrapper = mount(CustomerReviewForm, { props: { products } })
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.get('[name="product"]').setValue('line-1')
    await wrapper.get('[name="rating"]').setValue('4')
    await wrapper.get('[name="title"]').setValue('Warm')
    await wrapper.get('[name="body"]').setValue('Kept my hands warm.')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toEqual([[{ lineItemId: 'line-1', rating: 4, title: 'Warm', body: 'Kept my hands warm.' }]])
    expect(wrapper.find('[name="email"]').exists()).toBe(false)
  })
  it('keeps the submitted content locked while the outcome is unresolved', async () => {
    const wrapper = mount(CustomerReviewForm, { props: { products, locked: true } })
    expect(wrapper.get('fieldset').attributes('disabled')).toBeDefined()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })
})
