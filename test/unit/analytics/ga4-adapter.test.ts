import { describe, expect, it } from 'vitest'
import { toGa4Event } from '../../../services/adapters/ga4.adapter'

const context = { pageLocation: 'https://www.ozero.com/product/gloves', pageReferrer: '', pageTitle: 'Gloves', locale: 'en', country: 'US', navigationId: 1 }
const item = { productId: 'gid://shopify/Product/9007199254740993', variantId: 'gid://shopify/ProductVariant/20', name: 'Gloves', price: 19.95, quantity: 2 }

describe('GA4 event adapter', () => {
  it('keeps IDs as strings, computes only merchandise value, and strips unknown fields', () => {
    const result = toGa4Event({ name: 'add_to_cart', payload: { currency: 'USD', items: [item], email: 'private@example.com', value: 999, checkoutUrl: 'secret' } }, context)
    expect(result?.params.value).toBe(39.9)
    expect(result?.params.items).toEqual([expect.objectContaining({ item_id: '9007199254740993', item_variant: '20', quantity: 2, price: 19.95 })])
    expect(JSON.stringify(result)).not.toMatch(/private|secret|999|navigationId/)
  })
  it('does not divide JPY amounts by 100', () => {
    expect(toGa4Event({ name: 'view_cart', payload: { currency: 'JPY', items: [{ ...item, price: 2980 }] } }, context)?.params.value).toBe(5960)
  })
  it('maps begin_checkout as a standard ecommerce event', () => {
    const result = toGa4Event({ name: 'begin_checkout', payload: { currency: 'USD', items: [item] } }, context)
    expect(result).toEqual(expect.objectContaining({
      name: 'begin_checkout',
      params: expect.objectContaining({ currency: 'USD', value: 39.9 }),
    }))
  })
  it.each(['purchase', 'add_payment_info', 'unknown'])('never emits Shopify-owned or unknown %s events', name => {
    expect(toGa4Event({ name, payload: {} }, context)).toBeNull()
  })
  it('rejects incomplete and nonfinite ecommerce amounts', () => {
    expect(toGa4Event({ name: 'add_to_cart', payload: { items: [item] } }, context)).toBeNull()
    expect(toGa4Event({ name: 'add_to_cart', payload: { currency: 'USD', items: [{ ...item, price: NaN }] } }, context)).toBeNull()
  })
  it('uses runtime page context rather than a newsletter raw URL or visitor ID', () => {
    const result = toGa4Event({ name: 'newsletter_popup_success', payload: { trigger: 'delay', offerCode: 'WELCOME15', visitorId: 'private', pagePath: '/orders/secret' } }, context)
    expect(result?.params.page_location).toBe(context.pageLocation)
    expect(JSON.stringify(result)).not.toMatch(/private|secret/)
  })
})
