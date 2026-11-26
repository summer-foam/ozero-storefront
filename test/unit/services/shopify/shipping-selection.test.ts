import { describe, expect, it, vi } from 'vitest'
import { mapShopifyShipping } from '~~/services/adapters/shopify-shipping.adapter'
import {
  parseShippingSelectOptionRequest,
  quoteShopifyShipping,
  selectShopifyShippingOptions,
} from '~~/services/shopify/shipping'
import { resolveServerShippingPolicy } from '~~/server/utils/shopify/effective-shipping-policy'
import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'

const group = (id: string, amounts: string[], currencyCode = 'USD', selectedHandle?: string) => ({
  id,
  ...(selectedHandle ? { selectedDeliveryOption: { handle: selectedHandle } } : {}),
  deliveryOptions: amounts.map((amount, index) => ({
    handle: `${id}-${index}`,
    title: index === 0 ? 'Standard' : 'Express',
    deliveryMethodType: 'SHIPPING',
    estimatedCost: { amount, currencyCode },
  })),
})

const shopifyConfig: ShopifyRuntimeConfig = {
  storeDomain: 'ozero.myshopify.com',
  storefrontPrivateToken: 'sf-token',
  storefrontApiVersion: '2026-07',
  defaultCurrency: 'USD',
  customerAccountClientId: '',
  customerAccountClientSecret: '',
  adminApiToken: 'admin-token',
}

describe('dynamic shipping enhancements (1.A)', () => {
  it('uses selected delivery option cost and clears isFrom when every group has a selection', () => {
    const estimate = mapShopifyShipping([group('g1', ['10.00', '25.00'], 'USD', 'g1-1')], 'USD')
    expect(estimate).toMatchObject({
      status: 'ready',
      amountCents: 2500,
      currency: 'USD',
      isFrom: false,
      groups: [{ id: 'g1', selectedHandle: 'g1-1' }],
    })
  })

  it('supports non-USD market currency for dynamic quotes while rejecting currency mismatches', async () => {
    const jpyMoney = { amount: '4500', currencyCode: 'JPY' }
    const cartId = 'gid://shopify/Cart/jp?key=secret'
    const rawCart = {
      id: cartId,
      buyerIdentity: { countryCode: 'JP' },
      cost: { subtotalAmount: jpyMoney, totalAmount: jpyMoney },
      lines: { nodes: [], pageInfo: { hasNextPage: false } },
      delivery: { addresses: [] },
    }
    const query = vi.fn()
      .mockResolvedValueOnce({ cart: rawCart })
      .mockResolvedValueOnce({ cartDeliveryAddressesAdd: { cart: { id: cartId }, userErrors: [] } })
      .mockResolvedValueOnce({
        cart: {
          ...rawCart,
          deliveryGroups: {
            nodes: [group('jp-1', ['800', '1500'], 'JPY', 'jp-1-0')],
            pageInfo: { hasNextPage: false, endCursor: null },
          },
        },
      })

    const result = await quoteShopifyShipping(
      {
        cartId,
        country: 'JP',
        language: 'JA',
        address: { address1: '1-1 Marunouchi', city: 'Chiyoda', zip: '100-0005', countryCode: 'JP' },
      },
      { query },
      false,
    )

    expect(result.estimate).toMatchObject({
      status: 'ready',
      currency: 'JPY',
      amountCents: 80000,
      isFrom: false,
    })
  })

  it('persists selected delivery options via cartSelectedDeliveryOptionsUpdate', async () => {
    const cartId = 'gid://shopify/Cart/select?key=secret'
    const usdMoney = { amount: '50.00', currencyCode: 'USD' }
    const rawCart = {
      id: cartId,
      buyerIdentity: { countryCode: 'US' },
      cost: { subtotalAmount: usdMoney, totalAmount: usdMoney },
      lines: { nodes: [], pageInfo: { hasNextPage: false } },
    }

    expect(() => parseShippingSelectOptionRequest({ cartId, country: 'US', language: 'EN', selectedDeliveryOptions: [] })).toThrow()

    const query = vi.fn()
      .mockResolvedValueOnce({ cart: rawCart })
      .mockResolvedValueOnce({ cartSelectedDeliveryOptionsUpdate: { cart: { id: cartId }, userErrors: [] } })
      .mockResolvedValueOnce({
        cart: {
          ...rawCart,
          deliveryGroups: {
            nodes: [group('g1', ['10.00', '22.50'], 'USD', 'g1-1')],
            pageInfo: { hasNextPage: false, endCursor: null },
          },
        },
      })

    const result = await selectShopifyShippingOptions(
      {
        cartId,
        country: 'US',
        language: 'EN',
        selectedDeliveryOptions: [{ deliveryGroupId: 'g1', deliveryOptionHandle: 'g1-1' }],
      },
      { query },
      false,
    )

    expect(query.mock.calls[1]![0]).toContain('cartSelectedDeliveryOptionsUpdate')
    expect(result.estimate).toMatchObject({
      status: 'ready',
      amountCents: 2250,
      isFrom: false,
      groups: [{ id: 'g1', selectedHandle: 'g1-1' }],
    })
  })

  it('unlocks dynamic shipping on the server when Admin deliveryProfiles derive dynamic mode', async () => {
    const dynamicPolicy = {
      mode: 'dynamic' as const,
      currency: 'USD' as const,
      fixedFeeCents: null,
      includeCarrierRates: true,
      freeShipping: null,
    }
    const reader = vi.fn().mockResolvedValue(dynamicPolicy)

    const resolved = await resolveServerShippingPolicy(
      { shippingMode: 'fixed', shippingFixedFeeCents: 1000 },
      shopifyConfig,
      'US',
      reader,
    )

    expect(reader).toHaveBeenCalledWith(shopifyConfig, 'US')
    expect(resolved).toEqual(dynamicPolicy)
  })
})
