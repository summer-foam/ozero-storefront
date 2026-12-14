// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import ProductPurchasePanel from '~~/components/product/ProductPurchasePanel.vue'
import ProductPurchaseAction from '~~/components/product/ProductPurchaseAction.vue'
import { ProductPurchaseKey, type ProductPurchase } from '~~/composables/useProductPurchase'
import type { ProductDetail } from '~~/types/product'
import { mapShopifyProductDetail } from '~~/services/adapters/shopify-product.adapter'

describe('ProductPurchasePanel feedback', () => {
  it('renders distinct catalog colors and updates selection without losing the swatches', async () => {
    const purchase = reactive({ selectedColor: '', unavailableColors: [], quantity: 1, maxQuantity: 250 })
    const product = mapShopifyProductDetail({ options: [{ name: 'Color', values: ['Black', 'Yellow', '灰色'] }] })
    const wrapper = mount(ProductPurchasePanel, {
      props: { product },
      global: {
        provide: { [ProductPurchaseKey as symbol]: purchase },
        stubs: { ProductSummary: true, QuantityStepper: true, ProductPurchaseAction: true, ProductDetailsList: true, ProductInformation: true },
      },
    })
    const black = wrapper.get('#pdp-color-options button[aria-label="Black"]')
    expect(black.attributes('style')).toContain('#1a1a1a')
    expect(black.attributes('aria-pressed')).toBe('false')
    const yellow = wrapper.get('button[aria-label="Yellow"]')
    expect(yellow.attributes('style')).toContain('#f2c230')
    expect(wrapper.get('button[aria-label="灰色"]').attributes('style')).toContain('#808080')
    await yellow.trigger('click')
    expect(purchase.selectedColor).toBe('Yellow')
    expect(yellow.attributes('aria-pressed')).toBe('true')
    expect(yellow.attributes('style')).toContain('#f2c230')
    wrapper.unmount()
  })
  it('keeps colour options as swatches and lets sold-out colours be selected', async () => {
    const purchase = reactive({
      selectedColor: 'navy', unavailableColors: ['pattern'], quantity: 1, maxQuantity: 250,
    })
    const wrapper = mount(ProductPurchasePanel, {
      props: {
        product: {
          title: 'Glove', sizes: [], features: [],
          colors: [
            { id: 'navy', name: 'Navy', swatch: '#000080' },
            { id: 'pattern', name: 'Pattern', image: '/pattern.jpg' },
          ],
        } as unknown as ProductDetail,
      },
      global: {
        provide: { [ProductPurchaseKey as symbol]: purchase },
        stubs: { ProductSummary: true, QuantityStepper: true, ProductPurchaseAction: true, ProductDetailsList: true, ProductInformation: true },
      },
    })
    const navy = wrapper.get('button[aria-label="Navy"]')
    const pattern = wrapper.get('button[aria-label="Pattern (sold out)"]')
    expect(pattern.find('img').exists()).toBe(false)
    expect(pattern.attributes('style')?.toLowerCase()).toContain('background-color: #e2e2e2')
    expect(navy.attributes('aria-pressed')).toBe('true')
    expect(pattern.attributes('disabled')).toBeUndefined()
    await pattern.trigger('click')
    expect(purchase.selectedColor).toBe('pattern')
    expect(pattern.attributes('aria-pressed')).toBe('true')
    expect(navy.attributes('aria-pressed')).toBe('false')
    wrapper.unmount()
  })

  it('guides the shopper to colour, then size, and submits a complete selection', async () => {
    function addTarget(id: string) {
      const section = document.createElement('div')
      const option = document.createElement('button')
      section.id = id
      section.scrollIntoView = vi.fn()
      option.setAttribute('aria-pressed', 'false')
      section.append(option)
      document.body.append(section)
      return { section, option }
    }
    const color = addTarget('pdp-color-options')
    const size = addTarget('pdp-size-options')
    const purchase = reactive({ needsColor: true, selectedColor: '', needsSize: true, selectedSize: '', isSubmitting: false, isActionable: false, submit: vi.fn() })
    const wrapper = mount(ProductPurchaseAction, { global: { provide: { [ProductPurchaseKey as symbol]: purchase }, stubs: { UIcon: true } } })
    const action = wrapper.get('button')
    expect(action.text()).toBe('Select a color')
    await action.trigger('click')
    expect(color.section.scrollIntoView).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(color.option)
    purchase.selectedColor = 'Black'
    await wrapper.vm.$nextTick()
    expect(action.text()).toBe('Select a size')
    await action.trigger('click')
    expect(size.section.scrollIntoView).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(size.option)
    expect(purchase.submit).not.toHaveBeenCalled()
    purchase.selectedSize = 'M'
    purchase.isActionable = true
    await wrapper.vm.$nextTick()
    expect(action.text()).toBe('Add to Bag')
    await action.trigger('click')
    expect(purchase.submit).toHaveBeenCalledOnce()
    wrapper.unmount()
    color.section.remove()
    size.section.remove()
  })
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
