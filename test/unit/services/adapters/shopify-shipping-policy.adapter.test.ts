import { describe, expect, it } from 'vitest'
import {
  mapShopifyDeliveryProfilesToPolicy,
  type ShopifyDeliveryProfile,
} from '../../../../services/adapters/shopify-shipping-policy.adapter'

function makeProfile(
  zones: NonNullable<NonNullable<ShopifyDeliveryProfile['profileLocationGroups']>[number]['locationGroupZones']>['nodes'],
  overrides: Partial<ShopifyDeliveryProfile> = {},
): ShopifyDeliveryProfile {
  return {
    id: 'gid://shopify/DeliveryProfile/1',
    name: 'General',
    default: true,
    profileItems: { nodes: [] },
    profileLocationGroups: [{ locationGroupZones: { nodes: zones } }],
    ...overrides,
  }
}

describe('mapShopifyDeliveryProfilesToPolicy', () => {
  it('derives $0 fixed free shipping when the destination country has an unconditional $0 rate (US free shipping)', () => {
    const profile = makeProfile([
      {
        zone: { id: 'z-us', name: 'United States', countries: [{ code: { countryCode: 'US', restOfWorld: false } }] },
        methodDefinitions: {
          nodes: [
            {
              id: 'm1',
              name: 'Free Standard Shipping',
              active: true,
              rateProvider: { __typename: 'DeliveryRateDefinition', price: { amount: '0.00', currencyCode: 'USD' } },
              methodConditions: [],
            },
            {
              id: 'm2',
              name: 'Express Shipping',
              active: true,
              rateProvider: { __typename: 'DeliveryRateDefinition', price: { amount: '15.00', currencyCode: 'USD' } },
              methodConditions: [],
            },
          ],
        },
      },
    ])

    expect(mapShopifyDeliveryProfilesToPolicy([profile], 'US')).toEqual({
      mode: 'fixed',
      currency: 'USD',
      fixedFeeCents: 0,
      includeCarrierRates: false,
      freeShipping: null,
    })
  })

  it('derives fixed base rate and free-shipping threshold from price conditions', () => {
    const profile = makeProfile([
      {
        zone: { id: 'z-jp', name: 'Japan', countries: [{ code: { countryCode: 'JP', restOfWorld: false } }] },
        methodDefinitions: {
          nodes: [
            {
              id: 'm1',
              name: 'Standard',
              active: true,
              rateProvider: { __typename: 'DeliveryRateDefinition', price: { amount: '12.00', currencyCode: 'USD' } },
              methodConditions: [
                { field: 'TOTAL_PRICE', operator: 'LESS_THAN_OR_EQUAL_TO', conditionCriteria: { __typename: 'MoneyV2', amount: '79.99', currencyCode: 'USD' } },
              ],
            },
            {
              id: 'm2',
              name: 'Free Shipping $80+',
              active: true,
              rateProvider: { __typename: 'DeliveryRateDefinition', price: { amount: '0', currencyCode: 'USD' } },
              methodConditions: [
                { field: 'TOTAL_PRICE', operator: 'GREATER_THAN_OR_EQUAL_TO', conditionCriteria: { __typename: 'MoneyV2', amount: '80.00', currencyCode: 'USD' } },
              ],
            },
          ],
        },
      },
    ])

    expect(mapShopifyDeliveryProfilesToPolicy([profile], 'jp')).toEqual({
      mode: 'fixed',
      currency: 'USD',
      fixedFeeCents: 1200,
      includeCarrierRates: false,
      freeShipping: {
        thresholdCents: 8000,
        currency: 'USD',
        countries: ['JP'],
        basis: 'after-discounts',
      },
    })
  })

  it('falls back to Rest of World zone when exact country is absent', () => {
    const profile = makeProfile([
      {
        zone: { id: 'z-row', name: 'Rest of World', countries: [{ code: { countryCode: null, restOfWorld: true } }] },
        methodDefinitions: {
          nodes: [
            {
              id: 'm1',
              name: 'International Standard',
              active: true,
              rateProvider: { __typename: 'DeliveryRateDefinition', price: { amount: '18.50', currencyCode: 'USD' } },
              methodConditions: [],
            },
          ],
        },
      },
    ])

    expect(mapShopifyDeliveryProfilesToPolicy([profile], 'KR')).toEqual({
      mode: 'fixed',
      currency: 'USD',
      fixedFeeCents: 1850,
      includeCarrierRates: false,
      freeShipping: null,
    })
  })

  it('degrades to dynamic quoting with carrier rates when carrier-calculated rates are present', () => {
    const profile = makeProfile([
      {
        zone: { id: 'z-us', name: 'US', countries: [{ code: { countryCode: 'US', restOfWorld: false } }] },
        methodDefinitions: {
          nodes: [
            {
              id: 'm1',
              name: 'UPS Live',
              active: true,
              rateProvider: { __typename: 'DeliveryParticipant' },
              methodConditions: [],
            },
          ],
        },
      },
    ])

    expect(mapShopifyDeliveryProfilesToPolicy([profile], 'US')).toEqual({
      mode: 'dynamic',
      currency: 'USD',
      fixedFeeCents: null,
      includeCarrierRates: true,
      freeShipping: null,
    })
  })

  it('degrades to dynamic quoting when weight-based conditions or custom product profiles exist', () => {
    const defaultProfile = makeProfile([
      {
        zone: { id: 'z-us', name: 'US', countries: [{ code: { countryCode: 'US', restOfWorld: false } }] },
        methodDefinitions: {
          nodes: [
            {
              id: 'm1',
              name: 'Standard',
              active: true,
              rateProvider: { __typename: 'DeliveryRateDefinition', price: { amount: '10.00', currencyCode: 'USD' } },
              methodConditions: [],
            },
          ],
        },
      },
    ])
    const customProfile = makeProfile([], {
      id: 'gid://shopify/DeliveryProfile/2',
      name: 'Oversized',
      default: false,
      profileItems: { nodes: [{ id: 'gid://shopify/DeliveryProfileItem/1' }] },
    })

    expect(mapShopifyDeliveryProfilesToPolicy([defaultProfile, customProfile], 'US')).toEqual({
      mode: 'dynamic',
      currency: 'USD',
      fixedFeeCents: null,
      includeCarrierRates: false,
      freeShipping: null,
    })
  })

  it('degrades to checkout mode when country has no active shipping methods or invalid country code', () => {
    const profile = makeProfile([])
    expect(mapShopifyDeliveryProfilesToPolicy([profile], 'US').mode).toBe('checkout')
    expect(mapShopifyDeliveryProfilesToPolicy([profile], 'invalid').mode).toBe('checkout')
    expect(mapShopifyDeliveryProfilesToPolicy([], 'US').mode).toBe('checkout')
  })
})
