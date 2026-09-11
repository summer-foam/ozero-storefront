import { describe, expect, it } from 'vitest'
import {
  TARBO_LOCALE_HEADER,
  buildTarboProxyHeaders,
  buildTarboProxyTarget,
  resolveTarboProxyMarket,
} from '../../../server/utils/tarbo-proxy'

describe('Tarbo proxy boundary', () => {
  it.each([
    'PayPal/CreatePayPalCheckout', 'stripePay/GetPaymentStatus',
    'STRIPEPAY/createPaymentIntent', 'order/Cart_SettleAccounts',
    'order/Cart_DirectPurchase', 'order/UpdateOrderPayMethod',
    'order/getOrderState', 'order/GetSettlementSuccessData',
    'ShoppingCart/CheckOutCart', '%50ayPal/CompletePayment',
    '%2550ayPal/PayPal_Approve', 'api/PayPal/PayPal_Create',
  ])('retires transaction proxy path %s', path => {
    expect(() => buildTarboProxyTarget('https://legacy.test/api', path, '?mock=true'))
      .toThrowError(/legacy payment/i)
  })
  it('maps enabled storefront locales to the only trusted upstream currency header', () => {
    expect(resolveTarboProxyMarket(undefined)).toMatchObject({ locale: 'en', currency: 'USD' })
    expect(resolveTarboProxyMarket('ja')).toMatchObject({ locale: 'ja', currency: 'JPY' })
  })

  it('rejects unknown and configured-but-disabled locale headers', () => {
    expect(() => resolveTarboProxyMarket('en-GB')).toThrowError(/invalid storefront locale/i)
    expect(() => resolveTarboProxyMarket('ko')).toThrowError(/invalid storefront locale/i)
  })

  it('forwards only required request headers and overwrites caller-controlled currency', () => {
    const headers = buildTarboProxyHeaders({
      accept: 'application/json',
      authorization: 'Bearer token-1',
      'content-type': 'application/json',
      cookie: 'session=secret',
      host: 'storefront.example',
      origin: 'https://storefront.example',
      referer: 'https://storefront.example/cart',
      currency: 'CAD',
      [TARBO_LOCALE_HEADER]: 'ja',
    }, resolveTarboProxyMarket('ja'))

    expect(Object.fromEntries(headers.entries())).toEqual({
      accept: 'application/json',
      authorization: 'Bearer token-1',
      'content-type': 'application/json',
      currency: 'JPY',
    })
  })

  it('keeps the upstream base fixed while preserving a safe path and query', () => {
    expect(buildTarboProxyTarget(
      'http://api.tarbo.shop/api',
      'Search/GetSearchDataSource',
      '?pageIndex=2&keyWord=winter',
    )).toBe('http://api.tarbo.shop/api/Search/GetSearchDataSource?pageIndex=2&keyWord=winter')
  })

  it.each([
    '../admin',
    'Search/../admin',
    'Search/%2e%2e/admin',
    'Search/%252e%252e/admin',
    'https://evil.example/steal',
    'Search\\GetSearchDataSource',
  ])('rejects traversal or open-proxy path %s', (path) => {
    expect(() => buildTarboProxyTarget('http://api.tarbo.shop/api', path, ''))
      .toThrowError(/invalid proxy path/i)
  })

  it('rejects a non-http upstream configuration', () => {
    expect(() => buildTarboProxyTarget('file:///etc', 'Search/List', ''))
      .toThrowError(/invalid upstream/i)
  })
})
