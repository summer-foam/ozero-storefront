import { describe, expect, it } from 'vitest'
import { mapShopifyNewsletterPromotion } from '../../../../services/adapters/shopify-newsletter-promotion.adapter'

describe('mapShopifyNewsletterPromotion', () => {
  it('returns disabled config when no entries or no enabled entries exist', () => {
    expect(mapShopifyNewsletterPromotion([]).enabled).toBe(false)
    expect(mapShopifyNewsletterPromotion([
      { handle: 'promo', enabled: { value: 'false' }, code: { value: 'WELCOME15' }, label: { value: '15% off' } },
    ]).enabled).toBe(false)
  })

  it('fails safe to disabled when enabled entry is missing code or label', () => {
    expect(mapShopifyNewsletterPromotion([
      { handle: 'promo', enabled: { value: 'true' }, code: { value: '' }, label: { value: '15% off' } },
    ]).enabled).toBe(false)
    expect(mapShopifyNewsletterPromotion([
      { handle: 'promo', enabled: { value: 'true' }, code: { value: 'WELCOME15' }, label: { value: '' } },
    ]).enabled).toBe(false)
  })

  it('maps enabled Shopify promotion metadata and image', () => {
    expect(mapShopifyNewsletterPromotion([
      {
        handle: 'fall-welcome',
        enabled: { value: 'true' },
        code: { value: 'WINTER10' },
        label: { value: '10% off' },
        terms: { value: 'Valid on first order.' },
        eyebrow: { value: 'Welcome' },
        subtitle: { value: 'Join OZERO' },
        heading: { value: 'Take 10% Off' },
        image: { reference: { image: { url: 'https://cdn.shopify.com/promo.jpg' } } },
      },
    ])).toEqual({
      enabled: true,
      offer: {
        code: 'WINTER10',
        label: '10% off',
        terms: 'Valid on first order.',
        autoExchange: false,
      },
      eyebrow: 'Welcome',
      subtitle: 'Join OZERO',
      heading: 'Take 10% Off',
      imageUrl: 'https://cdn.shopify.com/promo.jpg',
    })
  })
})
