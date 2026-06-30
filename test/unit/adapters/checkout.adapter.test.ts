import { describe, it, expect } from 'vitest'
import {
  mapCheckoutAddress,
  mapCheckoutShippingMethods,
  mapCheckoutSummary,
} from '../../../services/adapters/checkout.adapter'

describe('mapCheckoutSummary', () => {
  it('maps the summary numbers', () => {
    expect(mapCheckoutSummary({ subtotal: 100, shipping: 8, tax: 3, total: 111 })).toEqual({
      subtotal: 100,
      shipping: 8,
      discount: 0,
      tax: 3,
      total: 111,
      currency: 'USD',
    })
  })

  it('defaults missing numbers to 0', () => {
    expect(mapCheckoutSummary(undefined)).toEqual({
      subtotal: 0,
      shipping: 0,
      discount: 0,
      tax: 0,
      total: 0,
      currency: 'USD',
    })
  })

  it('maps Tarbo checkout totals and handling fees', () => {
    expect(mapCheckoutSummary({
      shoppingCartOriginalPrice: '120.50',
      shoppingCartDiscount: '10.5',
      shoppingCartTotalAmount: '110',
      currencySign: '$',
      handlingFees: {
        paypal: '0.32',
        stripe: '0.70',
      },
    })).toMatchObject({
      subtotal: 120.5,
      discount: 10.5,
      total: 110,
      currency: 'USD',
      handlingFees: {
        paypal: 0.32,
        stripe: 0.7,
      },
    })
  })

  it('maps checkout address fields from Tarbo address shapes', () => {
    expect(mapCheckoutAddress({
      countryRegion: 'United States',
      firstName: 'Ada',
      lastName: 'Lovelace',
      address: '1 Main Street',
      location: 'Apt 4',
      city: 'Denver',
      state: 'CO',
      zipCode: '80202',
      phone: '5551234567',
    })).toEqual({
      country: 'United States',
      firstName: 'Ada',
      lastName: 'Lovelace',
      address1: '1 Main Street',
      address2: 'Apt 4',
      city: 'Denver',
      state: 'CO',
      zipCode: '80202',
      phone: '5551234567',
    })
  })

  it('filters null shipping methods and maps delivery windows', () => {
    expect(mapCheckoutShippingMethods([
      null,
      {
        id: 5,
        name: 'Economy',
        price: 7.33,
        shortDeliveryTime: 2,
        longDeliveryTime: 8,
        deliveryTime: 'Economy Delivery',
        shippingType: 0,
        supportedCountriesId: 13,
      },
    ])).toEqual([
      {
        id: '5',
        label: 'Economy',
        description: 'Economy Delivery',
        price: 7.33,
        minDays: 2,
        maxDays: 8,
        shippingType: 0,
        supportedCountriesId: 13,
      },
    ])
  })
})
