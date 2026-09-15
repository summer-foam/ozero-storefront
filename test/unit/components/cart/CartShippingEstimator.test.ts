// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CartShippingEstimator from '~~/components/cart/CartShippingEstimator.vue'
import type { ShippingAddress, ShippingEstimate } from '~~/types/shipping'

const address: ShippingAddress = { address1: '', address2: '', city: '', provinceCode: '', zip: '', countryCode: 'US' }
const needsAddress: ShippingEstimate = { status: 'needs-address', source: null, amountCents: null, currency: 'USD', isFrom: false, groups: [] }

function mountEstimator(estimate: ShippingEstimate = needsAddress, overrides: Record<string, unknown> = {}) {
  return mount(CartShippingEstimator, {
    props: { address, estimate, ...overrides },
    global: {
      stubs: {
        UButton: { props: ['loading', 'disabled', 'type'], template: '<button :type="type" :disabled="disabled || loading"><slot /></button>' },
        UIcon: true,
      },
    },
  })
}

describe('CartShippingEstimator', () => {
  it('collects a real address, keeps country fixed, and emits the edited address', async () => {
    const wrapper = mountEstimator()
    await wrapper.get('summary').trigger('click')

    const country = wrapper.get('[name="countryCode"]')
    expect(country.attributes('readonly')).toBeDefined()
    expect(wrapper.text()).toContain('site country selector')
    expect(wrapper.get('[name="address1"]').attributes('required')).toBeDefined()
    expect(wrapper.get('[name="provinceCode"]').attributes('required')).toBeDefined()

    await wrapper.get('[name="address1"]').setValue('123 Main Street')
    expect(wrapper.emitted('update:address')?.at(-1)?.[0]).toMatchObject({ address1: '123 Main Street', countryCode: 'US' })
  })

  it('requires province only for US and Canada destinations', async () => {
    const wrapper = mountEstimator(needsAddress, { address: { ...address, countryCode: 'JP' } })
    await wrapper.get('summary').trigger('click')
    expect(wrapper.get('[name="provinceCode"]').attributes('required')).toBeUndefined()
  })

  it('emits estimate from a valid form and respects disabled state', async () => {
    const complete = { address1: '123 Main Street', city: 'Denver', provinceCode: 'CO', zip: '80202', countryCode: 'US' }
    const wrapper = mountEstimator(needsAddress, { address: complete })
    await wrapper.get('summary').trigger('click')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('estimate')).toEqual([[]])

    const disabled = mountEstimator(needsAddress, { address: complete, disabled: true })
    await disabled.get('summary').trigger('click')
    expect(disabled.get('button[type="submit"]').attributes('disabled')).toBeDefined()
  })

  it('shows every quoted delivery option and friendly loading and failure states', () => {
    const ready = mountEstimator({
      status: 'ready', source: 'shopify', amountCents: 1500, currency: 'USD', isFrom: true,
      groups: [
        { id: 'one', options: [{ handle: 'standard', title: 'Standard', amountCents: 1000 }] },
        { id: 'two', options: [{ handle: 'express', title: 'Express', amountCents: 2500 }] },
      ],
    })
    expect(ready.text()).toContain('Standard')
    expect(ready.text()).toContain('$10.00')
    expect(ready.text()).toContain('Express')
    expect(ready.text()).toContain('$25.00')

    expect(mountEstimator({ ...needsAddress, status: 'loading' }, { loading: true }).text()).toContain('Checking delivery options')
    expect(mountEstimator({ ...needsAddress, status: 'unavailable', reason: 'no-options' }).text()).toContain('No delivery options')
    expect(mountEstimator({ ...needsAddress, status: 'unavailable', reason: 'request-failed' }).text()).toContain('couldn’t estimate shipping')
  })
})
