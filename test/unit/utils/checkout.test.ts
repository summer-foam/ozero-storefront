import { describe, expect, it } from 'vitest'
import {
  CHECKOUT_STEPS,
  calculateCheckoutTotal,
  getFirstIncompleteCheckoutStep,
  validateCheckoutAddress,
  validateCheckoutContact,
} from '../../../utils/checkout'
import type { CheckoutAddress, CheckoutContact, CheckoutStateSnapshot } from '../../../types/checkout'

const contact: CheckoutContact = {
  email: 'shopper@example.com',
  acceptsMarketing: false,
}

const address: CheckoutAddress = {
  country: 'United States',
  firstName: 'Ada',
  lastName: 'Lovelace',
  address1: '1 Main Street',
  address2: '',
  city: 'Denver',
  state: 'CO',
  zipCode: '80202',
  phone: '5551234567',
}

function snapshot(overrides: Partial<CheckoutStateSnapshot> = {}): CheckoutStateSnapshot {
  return {
    contact,
    address,
    shippingMethodId: 'standard',
    paymentProvider: 'stripe',
    ...overrides,
  }
}

describe('checkout utils', () => {
  it('defines the lululemon-style checkout step order', () => {
    expect(CHECKOUT_STEPS.map(step => step.id)).toEqual(['contact', 'shipping', 'payment', 'review'])
  })

  it('validates contact email and US-first address fields', () => {
    expect(validateCheckoutContact(contact)).toEqual({})
    expect(validateCheckoutContact({ ...contact, email: 'bad-email' })).toMatchObject({
      email: 'Enter a valid email address.',
    })

    expect(validateCheckoutAddress(address)).toEqual({})
    expect(validateCheckoutAddress({ ...address, state: '', zipCode: 'abc' })).toMatchObject({
      state: 'Select a state.',
      zipCode: 'Enter a valid ZIP code.',
    })
  })

  it('finds the first incomplete step for step gating', () => {
    expect(getFirstIncompleteCheckoutStep(snapshot({ contact: { ...contact, email: '' } }))).toBe('contact')
    expect(getFirstIncompleteCheckoutStep(snapshot({ shippingMethodId: '' }))).toBe('shipping')
    expect(getFirstIncompleteCheckoutStep(snapshot({ paymentProvider: null }))).toBe('payment')
    expect(getFirstIncompleteCheckoutStep(snapshot())).toBe('review')
  })

  it('calculates total with shipping and mock tax', () => {
    expect(calculateCheckoutTotal({
      subtotal: 128,
      discount: 8,
      shipping: 20,
      tax: 0,
    })).toBe(140)
  })
})
