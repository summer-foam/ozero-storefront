// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CartSummary from '~~/components/cart/CartSummary.vue'

function mountSummary(overrides: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
  return mount(CartSummary, {
    props: {
      subtotal: 128,
      discount: 0,
      shipping: 0,
      total: 128,
      currency: 'USD',
      ...overrides,
    },
    slots,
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
  it('places promotion controls between the amount rows and final total', () => {
    const wrapper = mountSummary({}, { promotion: '<div>Promotion controls</div>' })
    const text = wrapper.text()

    expect(text).toContain('Promotion controls')
    expect(text.indexOf('Tax')).toBeLessThan(text.indexOf('Promotion controls'))
    expect(text.indexOf('Promotion controls')).toBeLessThan(text.indexOf('Estimated Total'))
  })

  it('offers a single hosted checkout action', async () => {
    const wrapper = mountSummary()

    expect(wrapper.text()).toContain('CHECKOUT')
    expect(wrapper.text()).not.toContain('PayPal')
    expect(wrapper.text()).not.toContain('Stripe Express')

    const checkout = wrapper.get('button')
    expect(checkout.attributes('disabled')).toBeUndefined()
    await checkout.trigger('click')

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

  it('renders a quoted from-price and identifies a merchandise-only total', () => {
    const wrapper = mountSummary({
      subtotal: 60,
      discount: 8,
      shippingEstimate: {
        status: 'ready', source: 'shopify', amountCents: 1299, currency: 'USD', isFrom: true, groups: [],
      },
      merchandiseOnly: true,
      total: 52,
    })

    expect(wrapper.text()).toContain('Subtotal$60.00')
    expect(wrapper.text()).toContain('Discount-$8.00')
    expect(wrapper.text()).toContain('Subtotal after discounts')
    expect(wrapper.text()).toContain('Shipping from')
    expect(wrapper.text()).toContain('$12.99')
    expect(wrapper.text()).toContain('USD $52.00')
    expect(wrapper.text()).toContain('confirmed at checkout')
  })

  it('does not show a stale legacy shipping amount when an estimate is unknown', () => {
    const wrapper = mountSummary({
      shipping: 10,
      shippingEstimate: {
        status: 'needs-address', source: null, amountCents: null, currency: 'USD', isFrom: false, groups: [],
      },
    })
    expect(wrapper.text()).toContain('Calculated at checkout')
    expect(wrapper.text()).not.toContain('$10.00')
  })

  it('uses explicit checkout readiness independently of the displayed total', async () => {
    const ready = mountSummary({ total: null, canCheckout: true })
    expect(ready.get('button').attributes('disabled')).toBeUndefined()
    await ready.get('button').trigger('click')
    expect(ready.emitted('checkout')).toEqual([[]])

    const blocked = mountSummary({ total: 128, canCheckout: false })
    expect(blocked.get('button').attributes('disabled')).toBeDefined()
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
