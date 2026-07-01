import { describe, it, expect } from 'vitest'
import { compactObject, buildProductSchema, buildBreadcrumbSchema, buildFAQPageSchema } from '../../../utils/schema'

describe('compactObject', () => {
  it('drops undefined and null values', () => {
    expect(compactObject({ a: 1, b: undefined, c: null, d: 'x' })).toEqual({ a: 1, d: 'x' })
  })

  it('keeps falsy-but-defined values', () => {
    expect(compactObject({ a: 0, b: '', c: false })).toEqual({ a: 0, b: '', c: false })
  })

  it('returns empty object for all-empty input', () => {
    expect(compactObject({ a: undefined, b: null })).toEqual({})
  })
})

describe('buildProductSchema', () => {
  it('builds a Product schema and drops empty fields', () => {
    const schema = buildProductSchema({
      name: 'Thermal Pro Glove',
      image: 'https://cdn/g.jpg',
      description: 'Warm glove',
      price: 380,
      currency: 'HKD',
      availability: 'https://schema.org/InStock',
      url: 'https://ozero.com/product/thermal-pro',
    })
    expect(schema['@type']).toBe('Product')
    expect(schema.name).toBe('Thermal Pro Glove')
    const offers = schema.offers as Record<string, unknown>
    expect(offers.priceCurrency).toBe('HKD')
    expect(offers.price).toBe(380)
  })

  it('adds brand, sku and aggregateRating when provided', () => {
    const schema = buildProductSchema({
      name: 'Thermal Pro Glove',
      image: 'https://cdn/g.jpg',
      description: 'Warm glove',
      price: 380,
      currency: 'HKD',
      availability: 'https://schema.org/InStock',
      url: 'https://ozero.com/product/thermal-pro',
      brand: 'OZERO',
      sku: '101',
      rating: { average: 4.8, count: 126 },
    })
    expect(schema.sku).toBe('101')
    expect(schema.brand).toEqual({ '@type': 'Brand', name: 'OZERO' })
    expect(schema.aggregateRating).toEqual({
      '@type': 'AggregateRating',
      ratingValue: 4.8,
      reviewCount: 126,
    })
  })

  it('omits aggregateRating when there are no reviews', () => {
    const schema = buildProductSchema({
      name: 'Glove',
      image: '',
      description: '',
      price: 380,
      currency: 'HKD',
      availability: 'https://schema.org/InStock',
      url: '',
      rating: { average: 0, count: 0 },
    })
    expect('aggregateRating' in schema).toBe(false)
    expect('brand' in schema).toBe(false)
    expect('sku' in schema).toBe(false)
  })

  it('drops empty image/description/url fields', () => {
    const schema = buildProductSchema({
      name: 'Glove',
      image: '',
      description: '',
      price: 380,
      currency: 'HKD',
      availability: 'https://schema.org/InStock',
      url: '',
    })
    expect(schema.name).toBe('Glove')
    expect('image' in schema).toBe(false)
    expect('description' in schema).toBe(false)
    const offers = schema.offers as Record<string, unknown>
    expect(offers.url).toBeUndefined()
    expect(offers.price).toBe(380)
  })
})

describe('buildBreadcrumbSchema', () => {
  it('builds an ordered BreadcrumbList', () => {
    const schema = buildBreadcrumbSchema([
      { name: 'Home', url: 'https://ozero.com/' },
      { name: 'Gloves', url: 'https://ozero.com/collections/gloves' },
      { name: 'Thermal Pro Glove' },
    ])
    expect(schema['@type']).toBe('BreadcrumbList')
    expect(schema.itemListElement).toHaveLength(3)
    expect(schema.itemListElement[2]).toMatchObject({ position: 3, name: 'Thermal Pro Glove' })
  })
})

describe('buildFAQPageSchema', () => {
  it('builds FAQPage questions with accepted answers', () => {
    const schema = buildFAQPageSchema([
      { question: 'How long does shipping take?', answer: 'Most orders arrive within 5-10 business days.' },
      { question: 'Can I return my gloves?', answer: 'Returns are accepted within 30 days when items meet the policy.' },
    ])

    expect(schema['@type']).toBe('FAQPage')
    expect(schema.mainEntity).toEqual([
      {
        '@type': 'Question',
        name: 'How long does shipping take?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Most orders arrive within 5-10 business days.',
        },
      },
      {
        '@type': 'Question',
        name: 'Can I return my gloves?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Returns are accepted within 30 days when items meet the policy.',
        },
      },
    ])
  })
})
