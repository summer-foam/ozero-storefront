// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CartLineItem from '~~/components/cart/CartLineItem.vue'
import type { CartItem } from '~~/types/cart'

function cartItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    id: 'item-1',
    productId: 'product-1',
    skuId: 'sku-1',
    title: 'Winter Glove',
    quantity: 2,
    price: 20,
    image: '/glove.jpg',
    variant: 'Black / M',
    color: 'Black',
    size: 'M',
    currency: 'USD',
    originalPrice: 30,
    maxQuantity: 4,
    ...overrides,
  }
}

function mountLineItem(item: CartItem = cartItem()) {
  return mount(CartLineItem, {
    props: { item },
    global: {
      stubs: {
        NuxtImg: {
          props: ['src', 'alt'],
          template: '<img :src="src" :alt="alt" />',
        },
        UIcon: {
          props: ['name'],
          template: '<i :data-icon="name" />',
        },
      },
    },
  })
}

function mountCompactLineItem(item: CartItem = cartItem()) {
  return mount(CartLineItem, {
    props: { item, compact: true },
    global: {
      stubs: {
        NuxtImg: {
          props: ['src', 'alt'],
          template: '<img :src="src" :alt="alt" />',
        },
        UIcon: {
          props: ['name'],
          template: '<i :data-icon="name" />',
        },
      },
    },
  })
}

describe('CartLineItem', () => {
  it('renders structured color and size lines instead of duplicating the variant in the title', () => {
    const wrapper = mountLineItem()

    expect(wrapper.find('h2').text()).toBe('Winter Glove')
    expect(wrapper.text()).toContain('Color: Black')
    expect(wrapper.text()).toContain('Size: M')
    expect(wrapper.text()).toContain('Quantity')
    expect(wrapper.text()).toContain('Save for Later')
    expect(wrapper.text()).toContain('Edit')
    expect(wrapper.text()).toContain('Remove')
    expect(wrapper.find('select').exists()).toBe(false)
    expect(wrapper.find('[role=group][aria-label="Quantity for Winter Glove"]').exists()).toBe(true)
  })

  it('keeps the compact drawer row label and remove icon behavior', () => {
    const wrapper = mountCompactLineItem()

    expect(wrapper.text()).toContain('Qty:')
    expect(wrapper.text()).not.toContain('Save for Later')
    expect(wrapper.find('button[aria-label="Remove Winter Glove"]').exists()).toBe(true)
  })

  it('filters material treatment from legacy variant fallback specs', () => {
    const wrapper = mountLineItem(cartItem({
      color: undefined,
      size: undefined,
      variant: 'Color: Ash / Material treatment: Dura Lite nylon / Size: 38L / 材质处理: 尼龙',
    }))

    expect(wrapper.text()).toContain('Color: Ash')
    expect(wrapper.text()).toContain('Size: 38L')
    expect(wrapper.text()).not.toContain('Material treatment')
    expect(wrapper.text()).not.toContain('material')
    expect(wrapper.text()).not.toContain('材质处理')
    expect(wrapper.text()).not.toContain('Dura Lite nylon')
  })

  it('adds color and size labels to unlabeled legacy variant fallback specs', () => {
    const wrapper = mountLineItem(cartItem({
      color: undefined,
      size: undefined,
      variant: 'Ash / 38L',
    }))

    expect(wrapper.text()).toContain('Color: Ash')
    expect(wrapper.text()).toContain('Size: 38L')
    expect(wrapper.text()).not.toContain('Ash / 38L')
  })

  it.each([false, true])('emits single-step quantity updates (compact: %s)', async (compact) => {
    const wrapper = compact ? mountCompactLineItem() : mountLineItem()

    await wrapper.get('button[aria-label="Increase quantity"]').trigger('click')
    await wrapper.get('button[aria-label="Decrease quantity"]').trigger('click')

    expect(wrapper.emitted('updateQuantity')).toEqual([['sku-1', 3], ['sku-1', 1]])
  })

  it('disables decrement at one and increment at the item limit', async () => {
    const wrapper = mountLineItem(cartItem({ quantity: 1 }))
    const decrease = wrapper.get('button[aria-label="Decrease quantity"]')
    expect(decrease.attributes('disabled')).toBeDefined()
    await decrease.trigger('click')
    expect(wrapper.emitted('updateQuantity')).toBeUndefined()

    await wrapper.setProps({ item: cartItem({ quantity: 4 }) })
    const increase = wrapper.get('button[aria-label="Increase quantity"]')
    expect(increase.attributes('disabled')).toBeDefined()
    expect(decrease.attributes('disabled')).toBeUndefined()
    await increase.trigger('click')
    expect(wrapper.emitted('updateQuantity')).toBeUndefined()
  })

  it('retains the fallback maximum of ten when the item has no limit', () => {
    const wrapper = mountLineItem(cartItem({ quantity: 10, maxQuantity: undefined }))
    expect(wrapper.get('button[aria-label="Increase quantity"]').attributes('disabled')).toBeDefined()
  })

  it('shows subtotal price and subtotal strike price only when discounted', () => {
    const discounted = mountLineItem()

    expect(discounted.text()).toContain('$40.00')
    expect(discounted.text()).toContain('$60.00')
    expect(discounted.text()).not.toContain('$20.00')
    expect(discounted.text()).not.toContain('$30.00')

    const fullPrice = mountLineItem(cartItem({ originalPrice: 20 }))

    expect(fullPrice.text()).toContain('$40.00')
    expect(fullPrice.text()).not.toContain('$60.00')
  })

  it('uses backend line totals and only strikes a greater meaningful original amount', () => {
    const discounted = mountLineItem(cartItem({
      price: 20,
      quantity: 2,
      lineTotal: 30,
      lineSubtotal: 40,
      originalPrice: 18,
    }))

    expect(discounted.text()).toContain('$30.00')
    expect(discounted.text()).toContain('$40.00')
    expect(discounted.text()).not.toContain('$36.00')

    const noStrike = mountLineItem(cartItem({
      price: 20,
      quantity: 2,
      lineTotal: 40,
      lineSubtotal: 35,
      originalPrice: 20,
    }))
    expect(noStrike.text()).toContain('$40.00')
    expect(noStrike.find('.line-through').exists()).toBe(false)
  })
})
