import { createEvent } from 'h3'
import { describe, expect, it, vi } from 'vitest'
import { AnalyticsEventName, AnalyticsPageType } from '@shopify/hydrogen-react/analytics-constants'
import type { ClientBrowserParameters } from '@shopify/hydrogen-react/analytics-types'
import {
  inferShopifyPageType,
  normalizeShopifyShopId,
  toShopifyAnalyticsEvents,
} from '~~/services/adapters/shopify-analytics.adapter'
import { createShopifyAnalyticsSink } from '~~/services/analytics/shopify-analytics.sink'
import { extractShopifyAttributionHeaders } from '~~/server/utils/shopify/attribution-headers'

const browser: ClientBrowserParameters = {
  uniqueToken: 'user-token-123456',
  visitToken: 'visit-token-654321',
  url: 'https://ozero.com/product/winter-gloves',
  path: '/product/winter-gloves',
  search: '',
  referrer: 'https://ozero.com/',
  title: 'Winter Gloves | OZERO',
  userAgent: 'Vitest',
  navigationType: 'navigate',
  navigationApi: 'PerformanceNavigationTiming',
}

const allowedPermissions = {
  ready: true,
  analytics: true,
  marketing: true,
  saleOfData: true,
}

const baseContext = {
  pageLocation: 'https://ozero.com/product/winter-gloves',
  pageReferrer: 'https://ozero.com/',
  pageTitle: 'Winter Gloves | OZERO',
  locale: 'en',
  country: 'US',
  navigationId: 1,
}

describe('Shopify native analytics & attribution', () => {
  it('maps storefront routes (including localized prefixes) to Shopify page types', () => {
    expect(inferShopifyPageType('/')).toBe(AnalyticsPageType.home)
    expect(inferShopifyPageType('/ja')).toBe(AnalyticsPageType.home)
    expect(inferShopifyPageType('/ko/product/winter-gloves')).toBe(AnalyticsPageType.product)
    expect(inferShopifyPageType('/collections/winter')).toBe(AnalyticsPageType.collection)
    expect(inferShopifyPageType('/collections')).toBe(AnalyticsPageType.listCollections)
    expect(inferShopifyPageType('/ja/search/gloves')).toBe(AnalyticsPageType.search)
    expect(inferShopifyPageType('/cart')).toBe(AnalyticsPageType.cart)
    expect(inferShopifyPageType('/blog/care-guide')).toBe(AnalyticsPageType.article)
    expect(inferShopifyPageType('/policies/shipping')).toBe(AnalyticsPageType.policy)
  })

  it('normalizes shop IDs and converts storefront events to ShopifyAnalytics payloads', () => {
    expect(normalizeShopifyShopId('123456')).toBe('gid://shopify/Shop/123456')
    expect(normalizeShopifyShopId('gid://shopify/Shop/123456')).toBe('gid://shopify/Shop/123456')
    expect(normalizeShopifyShopId('invalid')).toBe('')

    const productEvents = toShopifyAnalyticsEvents(
      {
        name: 'view_item',
        params: {
          page_location: 'https://ozero.com/product/winter-gloves',
          currency: 'USD',
          value: 29,
          items: [{ item_id: '777', item_variant: '888', item_name: 'Winter Gloves', price: 29, quantity: 1 }],
        },
      },
      {
        shopId: 'gid://shopify/Shop/123456',
        storefrontId: '0',
        currency: 'USD',
        context: baseContext,
        permissions: allowedPermissions,
        browser,
      },
    )

    expect(productEvents).toHaveLength(1)
    expect(productEvents[0]).toMatchObject({
      eventName: AnalyticsEventName.PRODUCT_VIEW,
      payload: {
        shopId: 'gid://shopify/Shop/123456',
        resourceId: 'gid://shopify/Product/777',
        currency: 'USD',
        hasUserConsent: true,
        products: [{ productGid: 'gid://shopify/Product/777', variantGid: 'gid://shopify/ProductVariant/888', price: '29.00', quantity: 1 }],
      },
    })

    const cartEvents = toShopifyAnalyticsEvents(
      {
        name: 'add_to_cart',
        params: {
          page_location: 'https://ozero.com/product/winter-gloves',
          currency: 'USD',
          value: 58,
          items: [{ item_id: '777', item_variant: '888', item_name: 'Winter Gloves', price: 29, quantity: 2 }],
        },
      },
      {
        shopId: 'gid://shopify/Shop/123456',
        currency: 'USD',
        cartId: 'gid://shopify/Cart/abc?key=secret',
        context: baseContext,
        permissions: allowedPermissions,
        browser,
      },
    )

    expect(cartEvents).toHaveLength(1)
    expect(cartEvents[0]).toMatchObject({
      eventName: AnalyticsEventName.ADD_TO_CART,
      payload: {
        cartId: 'gid://shopify/Cart/abc?key=secret',
        totalValue: 58,
      },
    })
  })

  it('drops events when consent is denied or route is private', () => {
    const denied = toShopifyAnalyticsEvents(
      { name: 'page_view', params: { page_location: 'https://ozero.com/' } },
      {
        shopId: 'gid://shopify/Shop/123456',
        currency: 'USD',
        context: baseContext,
        permissions: { ...allowedPermissions, analytics: false },
        browser,
      },
    )
    expect(denied).toEqual([])

    const privateRoute = toShopifyAnalyticsEvents(
      { name: 'page_view', params: { page_location: 'https://ozero.com/private' } },
      {
        shopId: 'gid://shopify/Shop/123456',
        currency: 'USD',
        context: { ...baseContext, pageLocation: 'https://ozero.com/private' },
        permissions: allowedPermissions,
        browser,
      },
    )
    expect(privateRoute).toEqual([])
  })

  it('dispatches via Shopify sink only when enabled, consented, and shopId is available', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    const sink = createShopifyAnalyticsSink({
      enabled: true,
      getShopId: () => 'gid://shopify/Shop/123456',
      storefrontId: '0',
      shopDomain: 'ozero.com',
      getContext: () => baseContext,
      getPermissions: () => allowedPermissions,
      getCurrency: () => 'USD',
      getCartId: () => null,
      send,
      readBrowserParameters: () => browser,
    })

    await sink.send({ name: 'search', payload: { page_location: 'https://ozero.com/search/gloves', search_term: 'gloves' } })
    expect(send).toHaveBeenCalledOnce()
    expect(send.mock.calls[0]![0]).toMatchObject({
      eventName: AnalyticsEventName.SEARCH_VIEW,
      payload: { searchString: 'gloves', shopId: 'gid://shopify/Shop/123456' },
    })
    expect(send.mock.calls[0]![1]).toBe('ozero.com')
  })

  it('validates and forwards Shopify attribution headers on the server', () => {
    const validEvent = createEvent({
      headers: {
        'x-shopify-uniquetoken': 'abc12345-6789-0def',
        'x-shopify-visittoken': 'visit_9876543210',
      },
    } as never, {} as never)
    expect(extractShopifyAttributionHeaders(validEvent)).toEqual({
      'X-Shopify-UniqueToken': 'abc12345-6789-0def',
      'X-Shopify-VisitToken': 'visit_9876543210',
    })

    const badEvent = createEvent({
      headers: {
        'x-shopify-uniquetoken': 'bad\r\ninjection',
        'x-shopify-visittoken': 'short',
      },
    } as never, {} as never)
    expect(extractShopifyAttributionHeaders(badEvent)).toEqual({})
  })
})
