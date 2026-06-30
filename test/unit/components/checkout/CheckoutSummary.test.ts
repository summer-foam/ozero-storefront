// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CheckoutSummary from '~~/components/checkout/CheckoutSummary.vue'
import type { CartItem } from '~~/types/cart'
import type { CheckoutSummary as CheckoutSummaryModel } from '~~/types/checkout'

const item: CartItem = {
  id: 'line-1',
  productId: 'product-1',
  skuId: 'sku-1',
  title: 'OZERO Glove',
  quantity: 1,
  price: 128,
  image: '/glove.jpg',
  variant: 'Black / M',
  currency: 'USD',
}

const summary: CheckoutSummaryModel = {
  subtotal: 128,
  discount: 0,
  shipping: 0,
  tax: 0,
  total: 128,
  currency: 'USD',
}

function mountSummary() {
  return mount(CheckoutSummary, {
    props: {
      items: [item],
      summary,
      expressLoading: null,
    },
    global: {
      stubs: {
        NuxtImg: {
          props: ['src', 'alt'],
          template: '<img :src="src" :alt="alt" />',
        },
        UButton: {
          props: ['disabled', 'loading'],
          emits: ['click'],
          template: '<button type="button" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
        },
        UIcon: {
          props: ['name'],
          template: '<i :data-icon="name" />',
        },
      },
    },
  })
}

describe('CheckoutSummary', () => {
  it('renders order totals and express payment buttons', async () => {
    const wrapper = mountSummary()

    expect(wrapper.text()).toContain('Order summary')
    expect(wrapper.text()).toContain('$128.00')
    expect(wrapper.text()).toContain('PayPal')
    expect(wrapper.text()).toContain('Stripe')

    await wrapper.findAll('button').find(button => button.text().includes('PayPal'))?.trigger('click')

    expect(wrapper.emitted('express')).toEqual([['paypal']])
  })
})
