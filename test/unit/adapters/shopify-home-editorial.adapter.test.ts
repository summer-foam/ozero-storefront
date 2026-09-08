import { describe, expect, it } from 'vitest'
import { mapShopifyHomeEditorial } from '../../../services/adapters/shopify-home-editorial.adapter'

describe('mapShopifyHomeEditorial', () => {
  it('maps a complete Shopify metaobject into homepage editorial content', () => {
    const result = mapShopifyHomeEditorial([{
      handle: 'philosophy',
      eyebrow: { value: 'The OZERO Philosophy' },
      heading: { value: 'Grip the World.\nFeel Everything.' },
      body: { value: 'Built from first principles.' },
      image: { reference: { image: { url: 'https://cdn.shopify.com/editorial.jpg', altText: 'Gloves outdoors' } } },
      imageAlt: { value: 'Editorial override' },
      buttonLabel: { value: 'Read More' },
      buttonUrl: { value: '/about' },
    }])

    expect(result).toEqual({
      eyebrow: 'The OZERO Philosophy',
      title: 'Grip the World.\nFeel Everything.',
      body: 'Built from first principles.',
      imageSrc: 'https://cdn.shopify.com/editorial.jpg',
      imageAlt: 'Editorial override',
      cta: {
        label: 'Read More',
        to: '/about',
        ariaLabel: 'Read More',
      },
    })
  })

  it('uses the Shopify image alt text and filters incomplete entries', () => {
    const result = mapShopifyHomeEditorial([
      { heading: { value: '' }, image: { reference: { image: { url: 'https://cdn.shopify.com/invalid.jpg' } } } },
      {
        heading: { value: 'Designed for movement' },
        body: { value: 'Technical gloves for every element.' },
        image: { reference: { image: { url: 'https://cdn.shopify.com/valid.jpg', altText: 'Runner wearing gloves' } } },
        buttonLabel: { value: 'Discover OZERO' },
        buttonUrl: { value: '/about' },
      },
    ])

    expect(result?.title).toBe('Designed for movement')
    expect(result?.imageAlt).toBe('Runner wearing gloves')
  })
})
