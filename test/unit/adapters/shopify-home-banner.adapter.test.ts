import { describe, expect, it } from 'vitest'
import { mapShopifyHomeBanners } from '../../../services/adapters/shopify-home-banner.adapter'

describe('Shopify home banner adapter', () => {
  it('maps published metaobjects into sorted stable hero slides', () => {
    const slides = mapShopifyHomeBanners([
      {
        handle: 'second-banner',
        eyebrow: { value: 'Winter Ready' },
        heading: { value: 'Warmth for every mile' },
        description: { value: 'Cold-weather gloves for daily movement.' },
        desktopImage: {
          reference: {
            image: { url: 'https://cdn.shopify.com/second.jpg' },
          },
        },
        primaryButtonLabel: { value: 'Shop winter gloves' },
        primaryButtonUrl: { value: '/collections/winter-gloves' },
        secondaryButtonLabel: { value: 'Explore all' },
        secondaryButtonUrl: { value: '/collections' },
        sortOrder: { value: '20' },
      },
      {
        handle: 'first-banner',
        eyebrow: { value: 'New Season' },
        heading: { value: 'Engineered for every element' },
        description: { value: 'Protection, grip, and precision.' },
        desktopImage: {
          reference: {
            image: { url: 'https://cdn.shopify.com/first.jpg' },
          },
        },
        primaryButtonLabel: { value: 'Shop now' },
        primaryButtonUrl: { value: '/collections/new-arrivals' },
        secondaryButtonLabel: { value: 'Our story' },
        secondaryButtonUrl: { value: '/about' },
        sortOrder: { value: '10' },
      },
    ])

    expect(slides).toEqual([
      {
        eyebrow: 'New Season',
        title: 'Engineered for every element',
        subtitle: 'Protection, grip, and precision.',
        imageSrc: 'https://cdn.shopify.com/first.jpg',
        primaryCta: { label: 'Shop now', to: '/collections/new-arrivals' },
        secondaryCta: { label: 'Our story', to: '/about' },
      },
      {
        eyebrow: 'Winter Ready',
        title: 'Warmth for every mile',
        subtitle: 'Cold-weather gloves for daily movement.',
        imageSrc: 'https://cdn.shopify.com/second.jpg',
        primaryCta: { label: 'Shop winter gloves', to: '/collections/winter-gloves' },
        secondaryCta: { label: 'Explore all', to: '/collections' },
      },
    ])
  })

  it('drops incomplete banners and supplies safe CTA defaults', () => {
    const slides = mapShopifyHomeBanners([
      {
        handle: 'missing-image',
        heading: { value: 'Invisible banner' },
      },
      {
        handle: 'valid-banner',
        heading: { value: 'Ready for winter' },
        desktopImage: {
          reference: {
            image: { url: 'https://cdn.shopify.com/winter.jpg' },
          },
        },
      },
    ])

    expect(slides).toEqual([{
      eyebrow: '',
      title: 'Ready for winter',
      subtitle: '',
      imageSrc: 'https://cdn.shopify.com/winter.jpg',
      primaryCta: { label: 'Shop Now', to: '/' },
      secondaryCta: { label: 'Explore All', to: '/' },
    }])
  })

  it('places banners without a numeric sort order after explicitly sorted banners', () => {
    const slides = mapShopifyHomeBanners([
      {
        handle: 'unsorted',
        heading: { value: 'Unsorted banner' },
        desktopImage: { reference: { image: { url: 'https://cdn.shopify.com/unsorted.jpg' } } },
      },
      {
        handle: 'sorted',
        heading: { value: 'Sorted banner' },
        desktopImage: { reference: { image: { url: 'https://cdn.shopify.com/sorted.jpg' } } },
        sortOrder: { value: '5' },
      },
    ])

    expect(slides.map(slide => slide.title)).toEqual(['Sorted banner', 'Unsorted banner'])
  })
})
