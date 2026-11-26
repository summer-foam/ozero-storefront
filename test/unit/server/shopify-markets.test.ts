import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShopifyRuntimeConfig } from '../../../config/shopify-runtime'
import { clearStorefrontCache, invalidateStorefrontCacheTags } from '../../../server/utils/shopify/storefront-cache'
import {
  getStaticFallbackUsdMarkets,
  readStorefrontMarkets,
  resolveAllowedUsdCountriesForRequest,
} from '../../../server/utils/shopify/markets'

const { fetchMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
}))

vi.mock('~~/services/shopify/localization', async (importOriginal) => {
  const actual = await importOriginal<typeof import('~~/services/shopify/localization')>()
  return {
    ...actual,
    fetchShopifyUsdMarkets: fetchMock,
  }
})

const configuredShopify: ShopifyRuntimeConfig = {
  storeDomain: 'ozero-test.myshopify.com',
  storefrontPrivateToken: 'private-token',
  storefrontApiVersion: '2026-07',
  defaultCurrency: 'USD',
  customerAccountClientId: '',
  customerAccountClientSecret: '',
  adminApiToken: '',
}

describe('server Shopify USD markets helper', () => {
  beforeEach(async () => {
    fetchMock.mockReset()
    await clearStorefrontCache()
  })

  it('falls back cleanly to static USD markets when Shopify is unconfigured', async () => {
    const result = await readStorefrontMarkets({ ...configuredShopify, storefrontPrivateToken: '' }, 'JA')
    expect(result.source).toBe('fallback')
    expect(result.countries.map(c => c.isoCode)).toEqual(['US', 'JP', 'KR'])
    expect(result.countries.every(c => c.currencyCode === 'USD')).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('caches Shopify USD markets under the markets tag and re-fetches after invalidation', async () => {
    fetchMock.mockResolvedValue({
      source: 'shopify',
      defaultCountryCode: 'US',
      countries: [
        { isoCode: 'US', name: 'United States', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
        { isoCode: 'CA', name: 'Canada', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
      ],
    })

    const first = await readStorefrontMarkets(configuredShopify, 'EN')
    const second = await readStorefrontMarkets(configuredShopify, 'EN')
    expect(first.source).toBe('shopify')
    expect(second.countries.map(c => c.isoCode)).toEqual(['US', 'CA'])
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await invalidateStorefrontCacheTags(['markets'])
    await readStorefrontMarkets(configuredShopify, 'EN')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('does not cache fallback responses when Shopify upstream fails', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'))
    const degraded = await readStorefrontMarkets(configuredShopify, 'EN')
    expect(degraded).toEqual(getStaticFallbackUsdMarkets('EN'))

    fetchMock.mockResolvedValueOnce({
      source: 'shopify',
      defaultCountryCode: 'US',
      countries: [{ isoCode: 'US', name: 'United States', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] }],
    })
    const recovered = await readStorefrontMarkets(configuredShopify, 'EN')
    expect(recovered.source).toBe('shopify')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('allows dynamic USD countries from Shopify while rejecting non-USD or unknown countries', async () => {
    fetchMock.mockResolvedValue({
      source: 'shopify',
      defaultCountryCode: 'US',
      countries: [
        { isoCode: 'US', name: 'United States', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
        { isoCode: 'CA', name: 'Canada', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
      ],
    })

    const staticAllowed = await resolveAllowedUsdCountriesForRequest(configuredShopify, 'JP')
    expect(staticAllowed?.has('JP')).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()

    const dynamicAllowed = await resolveAllowedUsdCountriesForRequest(configuredShopify, 'CA')
    expect(dynamicAllowed?.has('CA')).toBe(true)
    expect(dynamicAllowed?.has('GB')).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
