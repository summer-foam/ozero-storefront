// @vitest-environment nuxt

import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import CheckoutContactForm from '~~/components/checkout/CheckoutContactForm.vue'
import type { CheckoutContact } from '~~/types/checkout'

async function mountContactForm(errors: Partial<Record<keyof CheckoutContact, string>> = {}) {
  return mountSuspended(CheckoutContactForm, {
    props: {
      contact: {
        email: '',
        acceptsMarketing: false,
      },
      errors,
    },
  })
}

describe('CheckoutContactForm', () => {
  it('associates both visible labels with their controls', async () => {
    const wrapper = await mountContactForm()
    const email = wrapper.get('input[type="email"]')
    const checkbox = wrapper.get('input[type="checkbox"]')

    expect(email.attributes('id')).toBeTruthy()
    expect(wrapper.get(`label[for="${email.attributes('id')}"]`).text())
      .toContain('Email address (for order notification)')
    expect(checkbox.attributes('id')).toBe('checkout-accepts-marketing')
    expect(wrapper.get('label[for="checkout-accepts-marketing"]').text())
      .toContain('Sign me up for OZERO emails')
  })

  it('connects the email validation message to the input', async () => {
    const wrapper = await mountContactForm({ email: 'Enter a valid email address' })
    const email = wrapper.get('input[type="email"]')
    const error = wrapper.get('[data-slot="error"]')

    expect(email.attributes('aria-invalid')).toBe('true')
    expect(email.attributes('aria-describedby')).toContain(error.attributes('id'))
    expect(error.text()).toBe('Enter a valid email address')
  })
})
