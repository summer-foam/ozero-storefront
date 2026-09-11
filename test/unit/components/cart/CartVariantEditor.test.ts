// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CartVariantEditor from '~~/components/cart/CartVariantEditor.vue'
import type { ProductDetail } from '~~/types/product'

const item = { id: 'line', productId: 'p', skuId: 'black-m', title: 'Gloves', quantity: 2, price: 10, image: '', variant: 'Black / M', currency: 'USD' }
const product = {
  id: 'p', title: 'Gloves', currency: 'USD', colors: [{ id: 'Black', name: 'Black' }], sizes: [{ id: 'M', label: 'M' }, { id: 'L', label: 'L' }, { id: 'XL', label: 'XL' }],
  variants: [
    { skuId: 'black-m', colorId: 'Black', sizeId: 'M', available: true, price: 10 },
    { skuId: 'black-l', colorId: 'Black', sizeId: 'L', available: true, price: 15 },
    { skuId: 'black-xl', colorId: 'Black', sizeId: 'XL', available: false, price: 15 },
  ],
} as ProductDetail
const stubs = {
  UModal: { props: ['open'], template: '<div v-if="open"><slot name="body" /><slot name="footer" /></div>' },
  UButton: { props: ['disabled', 'loading'], template: '<button :disabled="disabled || loading"><slot /></button>' },
  NuxtImg: true,
}
describe('cart variant editor', () => {
  it('preselects the current options, emits an available replacement and blocks sold-out selections', async () => {
    const wrapper = mount(CartVariantEditor, { props: { open: true, item, product }, global: { stubs } })
    expect(wrapper.findAll('button').find(button => button.text() === 'M')?.attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-test="confirm-variant"]').attributes('disabled')).toBeDefined()
    await wrapper.findAll('button').find(button => button.text() === 'L')!.trigger('click')
    await wrapper.get('[data-test="confirm-variant"]').trigger('click')
    expect(wrapper.emitted('confirm')).toEqual([['black-l']])
    await wrapper.findAll('button').find(button => button.text() === 'XL')!.trigger('click')
    expect(wrapper.get('[data-test="confirm-variant"]').attributes('disabled')).toBeDefined()
  })
  it('locks confirmation while saving and emits cancel without changing the cart', async () => {
    const wrapper = mount(CartVariantEditor, { props: { open: true, item, product }, global: { stubs } })
    await wrapper.get('[data-test="cancel-variant"]').trigger('click')
    expect(wrapper.emitted('close')).toEqual([[]])
    await wrapper.setProps({ busy: true })
    expect(wrapper.get('[data-test="confirm-variant"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-test="cancel-variant"]').attributes('disabled')).toBeDefined()
  })
})
