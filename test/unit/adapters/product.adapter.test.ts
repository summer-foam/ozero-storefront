import { describe, it, expect } from 'vitest'
import { mapProductCard, mapProductDetail } from '../../../services/adapters/product.adapter'

describe('mapProductCard', () => {
  it('maps backend fields to the stable ProductCard shape', () => {
    const raw = {
      id: 7,
      keyName: 'red-shoe',
      productName: 'Red Shoe',
      coverImage: 'https://cdn/red.jpg',
      sellingPrice: 49.9,
      currencyName: 'EUR',
    }
    expect(mapProductCard(raw)).toEqual({
      id: '7',
      slug: 'red-shoe',
      title: 'Red Shoe',
      image: 'https://cdn/red.jpg',
      price: 49.9,
      currency: 'EUR',
    })
  })

  it('falls back through the slug chain to id and applies defaults', () => {
    expect(mapProductCard({ id: 3 })).toEqual({
      id: '3',
      slug: '3',
      title: '',
      image: '',
      price: 0,
      currency: 'USD',
    })
  })

  it('returns safe defaults for empty input', () => {
    expect(mapProductCard(undefined)).toEqual({
      id: '',
      slug: '',
      title: '',
      image: '',
      price: 0,
      currency: 'USD',
    })
  })

  it('accepts alternate field names (slug/title/image/price)', () => {
    const raw = { id: 1, slug: 's', title: 't', image: 'i', price: 5 }
    expect(mapProductCard(raw)).toMatchObject({ slug: 's', title: 't', image: 'i', price: 5 })
  })
})

describe('mapProductDetail', () => {
  it('extends the card with a description', () => {
    const raw = { id: 1, productName: 'X', description: 'desc' }
    expect(mapProductDetail(raw)).toMatchObject({ id: '1', title: 'X', description: 'desc' })
  })

  it('falls back to detailInfo for description', () => {
    expect(mapProductDetail({ id: 1, detailInfo: 'info' }).description).toBe('info')
  })

  it('defaults description to empty string', () => {
    expect(mapProductDetail({ id: 1 }).description).toBe('')
  })
})
