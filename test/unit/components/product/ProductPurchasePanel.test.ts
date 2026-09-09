// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import ProductPurchasePanel from '~~/components/product/ProductPurchasePanel.vue'
import ProductPurchaseAction from '~~/components/product/ProductPurchaseAction.vue'
import { ProductPurchaseKey, type ProductPurchase } from '~~/composables/useProductPurchase'
import type { ProductDetail } from '~~/types/product'

describe('ProductPurchasePanel feedback', () => {
  it('renders busy state and an accessible persistent failure beside the purchase action', async () => {
    const purchase = reactive({
      isSubmitting: true, isActionable: false, addError: '', addLabel: 'Add to Bag', submit: vi.fn(),
      skuLabel: '', priceLabel: '$20.00', hasDiscount: false, soldOutOnline: false, quantity: 1, maxQuantity: 250,
    })
    const wrapper = mount(defineComponent({
      setup: () => () => h('div', [
        h(ProductPurchasePanel, { product: { title: 'Glove', colors: [], sizes: [], features: [] } as unknown as ProductDetail }),
        h(ProductPurchaseAction), // The same action instance used by the mobile sticky bar.
      ]),
    }), {
      global: {
        provide: { [ProductPurchaseKey as symbol]: purchase as unknown as ProductPurchase },
        mocks: { $t: (key: string) => key },
        stubs: { QuantityStepper: true, ProductDetailsList: true, UIcon: true },
      },
    })
    expect(wrapper.findAll('button')).toHaveLength(2)
    for (const button of wrapper.findAll('button')) {
      expect(button.attributes('disabled')).toBeDefined()
      expect(button.attributes('aria-busy')).toBe('true')
      expect(button.text()).toContain('commerce.product.adding')
    }
    purchase.isSubmitting = false
    purchase.isActionable = true
    purchase.addError = 'commerce.product.addFailed'
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[role="alert"]').text()).toContain('commerce.product.addFailed')
    const alerts = wrapper.findAll('[role="alert"]')
    expect(alerts).toHaveLength(2)
    expect(alerts[0]!.attributes('id')).not.toBe(alerts[1]!.attributes('id'))
    expect(wrapper.get('button').attributes('disabled')).toBeUndefined()
    await wrapper.get('button').trigger('click')
    expect(purchase.submit).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
})
