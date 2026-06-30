// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CartSummary from '~~/components/cart/CartSummary.vue'

function mountSummary() {
  return mount(CartSummary, {
    props: {
      subtotal: 128,
      discount: 0,
      shipping: 0,
      total: 128,
      currency: 'USD',
      expressLoading: null,
    },
    global: {
      stubs: {
        UButton: {
          props: ['loading'],
          emits: ['click'],
          template: '<button type="button" @click="$emit(\'click\')"><slot /></button>',
        },
      },
    },
  })
}

describe('CartSummary', () => {
  it('shows checkout and PayPal actions without exposing Stripe Express on the cart page', async () => {
    const wrapper = mountSummary()

    expect(wrapper.text()).toContain('PayPal')
    expect(wrapper.text()).toContain('CHECKOUT')
    expect(wrapper.text()).not.toContain('Stripe Express')

    await wrapper.findAll('button').find(button => button.text().includes('CHECKOUT'))?.trigger('click')
    await wrapper.findAll('button').find(button => button.text().includes('PayPal'))?.trigger('click')

    expect(wrapper.emitted('checkout')).toEqual([[]])
    expect(wrapper.emitted('express')).toEqual([['paypal']])
  })
})
