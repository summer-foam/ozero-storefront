// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CartFreeShipBar from '~~/components/cart/CartFreeShipBar.vue'

describe('CartFreeShipBar', () => {
  it('scopes remaining progress to the supplied destination', () => {
    const wrapper = mount(CartFreeShipBar, {
      props: { amountToFreeShip: 12.5, progress: 0.75, currency: 'USD', countryCode: 'US' },
      global: { stubs: { UProgress: { props: ['modelValue'], template: '<progress :value="modelValue" max="100" />' } } },
    })

    expect(wrapper.text()).toContain('Add $12.50 to reach the standard shipping threshold for US')
    expect(wrapper.get('progress').attributes('value')).toBe('75')
  })

  it('announces unlocked free shipping without a destination', () => {
    const wrapper = mount(CartFreeShipBar, {
      props: { amountToFreeShip: 0, progress: 1, currency: 'USD' },
      global: { stubs: { UProgress: true } },
    })
    expect(wrapper.text()).toContain('Standard shipping amount threshold reached')
  })
})
