import { describe, expect, it, vi } from 'vitest'
import { fetchShopifyUsdMarkets, STOREFRONT_LOCALIZATION_QUERY } from '../../../../services/shopify/localization'

describe('Shopify localization USD markets service', () => {
  it('queries Storefront localization and keeps only USD-configured countries', async () => {
    const query = vi.fn().mockResolvedValue({
      localization: {
        country: { isoCode: 'US', name: 'United States', currency: { isoCode: 'USD', symbol: '$' } },
        availableCountries: [
          {
            isoCode: 'US',
            name: 'United States',
            currency: { isoCode: 'USD', symbol: '$' },
            availableLanguages: [{ isoCode: 'EN', endonymName: 'English' }, { isoCode: 'JA', endonymName: '日本語' }],
          },
          {
            isoCode: 'JP',
            name: 'Japan',
            currency: { isoCode: 'JPY', symbol: '¥' },
            availableLanguages: [{ isoCode: 'JA', endonymName: '日本語' }],
          },
          {
            isoCode: 'CA',
            name: 'Canada',
            currency: { isoCode: 'USD', symbol: '$' },
            availableLanguages: [{ isoCode: 'EN', endonymName: 'English' }],
          },
          {
            isoCode: 'CA',
            name: 'Canada Duplicate',
            currency: { isoCode: 'USD', symbol: '$' },
            availableLanguages: [],
          },
        ],
      },
    })

    const result = await fetchShopifyUsdMarkets({ query }, 'ja')

    expect(query).toHaveBeenCalledWith(STOREFRONT_LOCALIZATION_QUERY, { language: 'JA' }, { timeoutMs: 8_000 })
    expect(result).toEqual({
      source: 'shopify',
      defaultCountryCode: 'US',
      countries: [
        {
          isoCode: 'US',
          name: 'United States',
          currencyCode: 'USD',
          currencySymbol: '$',
          availableLanguages: [
            { isoCode: 'EN', endonymName: 'English' },
            { isoCode: 'JA', endonymName: '日本語' },
          ],
        },
        {
          isoCode: 'CA',
          name: 'Canada',
          currencyCode: 'USD',
          currencySymbol: '$',
          availableLanguages: [{ isoCode: 'EN', endonymName: 'English' }],
        },
      ],
    })
  })

  it('throws when no USD countries are returned or response is malformed', async () => {
    const nonUsd = { query: vi.fn().mockResolvedValue({ localization: { availableCountries: [{ isoCode: 'JP', name: 'Japan', currency: { isoCode: 'JPY', symbol: '¥' } }] } }) }
    await expect(fetchShopifyUsdMarkets(nonUsd)).rejects.toThrow(/No USD markets/i)

    const malformed = { query: vi.fn().mockResolvedValue({ localization: null }) }
    await expect(fetchShopifyUsdMarkets(malformed)).rejects.toThrow(/Invalid Shopify localization/i)
  })
})
