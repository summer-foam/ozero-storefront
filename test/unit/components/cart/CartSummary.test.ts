// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CartSummary from '~~/components/cart/CartSummary.vue'

function mountSummary(overrides: Record<string, unknown> = {}) {
  return mount(CartSummary, {
    props: {
      subtotal: 128,
      discount: 0,
      shipping: 0,
      total: 128,
      currency: 'USD',
      ...overrides,
    },
    global: {
      stubs: {
        UButton: {
          props: ['loading', 'disabled'],
          emits: ['click'],
          template: '<button type="button" :disabled="disabled || loading" @click="$emit(\'click\')"><slot /></button>',
        },
      },
    },
  })
}

describe('CartSummary', () => {
  it('offers a single hosted checkout action', async () => {
    const wrapper = mountSummary()

    expect(wrapper.text()).toContain('CHECKOUT')
    expect(wrapper.text()).not.toContain('PayPal')
    expect(wrapper.text()).not.toContain('Stripe Express')

    await wrapper.findAll('button').find(button => button.text().includes('CHECKOUT'))?.trigger('click')

    expect(wrapper.emitted('checkout')).toEqual([[]])
    expect(wrapper.emitted('express')).toBeUndefined()
  })

  it('renders unknown and free shipping distinctly and supports a pending total', () => {
    const unknown = mountSummary({ shipping: null, total: null })
    expect(unknown.text()).toContain('Calculated at checkout')
    expect(unknown.text()).toContain('\u2014')

    const free = mountSummary({ shipping: 0 })
    expect(free.text()).toContain('FREE')
  })

  it.each([
    { loading: true },
    { updating: true },
    { syncError: true },
    { total: null },
  ])('disables checkout while the cart cannot safely proceed: %o', async (state) => {
    const wrapper = mountSummary(state)
    const checkout = wrapper.get('button')

    expect(checkout.attributes('disabled')).toBeDefined()
    await checkout.trigger('click')
    expect(wrapper.emitted('checkout')).toBeUndefined()
  })

  it('announces updating and synchronization states with the estimated-total note', () => {
    const updating = mountSummary({ updating: true })
    expect(updating.text()).toContain('Updating')

    const failed = mountSummary({ syncError: true })
    expect(failed.get('[role="alert"]').text()).not.toBe('')
    expect(failed.text()).toContain('Estimated total.')
  })
})
