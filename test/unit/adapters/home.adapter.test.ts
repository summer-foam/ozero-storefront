import { describe, it, expect } from 'vitest'
import { mapHomeData, mapHomeHero } from '../../../services/adapters/home.adapter'

describe('mapHomeHero', () => {
  it('maps a banner to the hero shape', () => {
    const hero = mapHomeHero({
      title: 'New Season',
      mainText: 'Engineered for\nEvery Element',
      subText: 'Built for warmth and grip.',
      image: 'https://cdn/hero.jpg',
      linkUrl: '/collections/winter-gloves',
    })
    expect(hero).toEqual({
      eyebrow: 'New Season',
      title: 'Engineered for\nEvery Element',
      subtitle: 'Built for warmth and grip.',
      imageSrc: 'https://cdn/hero.jpg',
      primaryCta: { label: 'Shop Now', to: '/collections/winter-gloves' },
      secondaryCta: { label: 'Explore All', to: '/' },
    })
  })

  it('falls back to / when the banner has no link', () => {
    expect(mapHomeHero({}).primaryCta.to).toBe('/')
  })

  it('normalizes the removed collections index link to home', () => {
    expect(mapHomeHero({ linkUrl: '/collections' }).primaryCta.to).toBe('/')
    expect(mapHomeHero({ linkUrl: '/collections/' }).primaryCta.to).toBe('/')
  })
})

describe('mapHomeData', () => {
  it('maps every banner to a slide and homeNewProducts to product cards', () => {
    const result = mapHomeData({
      bannerVMs: [
        { mainText: 'First', image: 'https://cdn/a.jpg' },
        { mainText: 'Second', image: 'https://cdn/b.jpg' },
      ],
      homeNewProducts: [
        {
          id: 1,
          keyName: 'thermal-gloves',
          productName: 'Thermal Gloves',
          productSKUInfos: [
            { isDefault: true, sellingPrice: 380, currencyName: 'HKD', coverImage: 'https://cdn/p.jpg' },
          ],
        },
      ],
    })

    expect(result.slides).toHaveLength(2)
    expect(result.slides[0].title).toBe('First')
    expect(result.slides[1].imageSrc).toBe('https://cdn/b.jpg')
    expect(result.products).toEqual([
      {
        id: '1',
        slug: 'thermal-gloves',
        title: 'Thermal Gloves',
        image: 'https://cdn/p.jpg',
        hoverImage: undefined,
        price: 380,
        originalPrice: undefined,
        currency: 'HKD',
        available: true,
      },
    ])
  })

  it('returns empty slides and product list for empty input', () => {
    const result = mapHomeData(undefined)
    expect(result.slides).toEqual([])
    expect(result.products).toEqual([])
  })
})
