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
        USelect: {
          name: 'USelect',
          props: ['modelValue', 'items', 'valueKey', 'size'],
          emits: ['update:modelValue'],
          template: `
            <select
              :value="modelValue"
              v-bind="$attrs"
              @change="$emit('update:modelValue', $event.target.value)"
            >
              <option
                v-for="item in items"
                :key="item[valueKey]"
                :value="item[valueKey]"
              >
                {{ item.label }}
              </option>
            </select>
          `,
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
        USelect: {
          name: 'USelect',
          props: ['modelValue', 'items', 'valueKey', 'size'],
          emits: ['update:modelValue'],
          template: `
            <select
              :value="modelValue"
              v-bind="$attrs"
              @change="$emit('update:modelValue', $event.target.value)"
            >
              <option
                v-for="item in items"
                :key="item[valueKey]"
                :value="item[valueKey]"
              >
                {{ item.label }}
              </option>
            </select>
          `,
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
    expect(wrapper.findComponent({ name: 'USelect' }).exists()).toBe(true)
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

  it('emits quantity updates from a USelect capped by maxQuantity', async () => {
    const wrapper = mountLineItem()
    const quantitySelect = wrapper.getComponent({ name: 'USelect' })

    expect(quantitySelect.props('items')).toEqual([
      { label: '1', value: 1 },
      { label: '2', value: 2 },
      { label: '3', value: 3 },
      { label: '4', value: 4 },
    ])
    expect(quantitySelect.props('modelValue')).toBe(2)

    await wrapper.get('select').setValue('3')

    expect(wrapper.emitted('updateQuantity')).toEqual([['sku-1', 3]])
  })

  it('uses a compact USelect size for the quantity selector', () => {
    const wrapper = mountLineItem()
    const quantitySelect = wrapper.getComponent({ name: 'USelect' })

    expect(quantitySelect.props('size')).toBe('xs')
    expect(quantitySelect.classes()).toContain('w-16')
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
})
