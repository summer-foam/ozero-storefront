// @vitest-environment nuxt

import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import CheckoutShippingForm from '~~/components/checkout/CheckoutShippingForm.vue'
import type { CheckoutAddress, CheckoutShippingMethod } from '~~/types/checkout'

const address: CheckoutAddress = {
  country: 'United States',
  firstName: '',
  lastName: '',
  phone: '',
  address1: '',
  address2: '',
  city: '',
  state: '',
  zipCode: '',
}

const methods: CheckoutShippingMethod[] = [
  {
    id: 'standard',
    label: 'Standard',
    description: 'Arrives in 5–7 business days',
    price: 0,
  },
  {
    id: 'express',
    label: 'Express',
    description: 'Arrives in 2–3 business days',
    price: 15,
  },
]

async function mountShippingForm() {
  return mountSuspended(CheckoutShippingForm, {
    props: {
      address: { ...address },
      errors: {},
      methods,
      selectedMethodId: 'standard',
    },
  })
}

describe('CheckoutShippingForm', () => {
  it('associates every address label with its control', async () => {
    const wrapper = await mountShippingForm()
    const fields = [
      ['checkout-shipping-country', 'Location'],
      ['checkout-shipping-first-name', 'First name'],
      ['checkout-shipping-last-name', 'Last name'],
      ['checkout-shipping-phone', 'Phone number'],
      ['checkout-shipping-address-1', 'Address'],
      ['checkout-shipping-address-2', 'Apartment, suite, or delivery note'],
      ['checkout-shipping-city', 'City'],
      ['checkout-shipping-state', 'State'],
      ['checkout-shipping-zip-code', 'ZIP code'],
    ] as const

    for (const [id, label] of fields) {
      expect(wrapper.get(`#${id}`).exists()).toBe(true)
      expect(wrapper.get(`label[for="${id}"]`).text()).toContain(label)
    }
  })

  it('associates every shipping method label with its radio control', async () => {
    const wrapper = await mountShippingForm()

    for (const method of methods) {
      const id = `checkout-shipping-method-${method.id}`
      const radio = wrapper.get(`input[id="${id}"]`)

      expect(radio.attributes('value')).toBe(method.id)
      expect(wrapper.get(`label[for="${id}"]`).text()).toContain(method.label)
    }
  })
})
