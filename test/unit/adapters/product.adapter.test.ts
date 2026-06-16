import { describe, it, expect } from 'vitest'
import { mapProductCard, mapProductDetail, mapBestSeller } from '../../../services/adapters/product.adapter'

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

  it('resolves price/image/currency from the default SKU when absent on the root', () => {
    const raw = {
      id: 9,
      keyName: 'k',
      productName: 'P',
      coverImage: null,
      productSKUInfos: [
        { isDefault: false, sellingPrice: 99, currencyName: 'HKD', coverImage: 'https://cdn/a.jpg' },
        { isDefault: true, sellingPrice: 380, currencyName: 'HKD', coverImage: 'https://cdn/default.jpg' },
      ],
    }
    expect(mapProductCard(raw)).toMatchObject({
      image: 'https://cdn/default.jpg',
      price: 380,
      currency: 'HKD',
    })
  })

  it('falls back to the first SKU when none is marked default', () => {
    const raw = { id: 1, productSKUInfos: [{ sellingPrice: 12, coverImage: 'https://cdn/first.jpg' }] }
    expect(mapProductCard(raw)).toMatchObject({ price: 12, image: 'https://cdn/first.jpg' })
  })
})

describe('mapBestSeller', () => {
  it('derives distinct colour swatches from SKUs and a badge from labels', () => {
    const result = mapBestSeller({
      id: 1,
      keyName: 'thermal-gloves',
      productName: 'Thermal Gloves',
      labels: 'Best Seller',
      productSKUInfos: [
        { isDefault: true, name: 'Black / M', sellingPrice: 380, currencyName: 'HKD', coverImage: 'https://cdn/black.jpg' },
        { isDefault: false, name: 'Black / L', sellingPrice: 380, currencyName: 'HKD', coverImage: 'https://cdn/black-l.jpg' },
        { isDefault: false, name: 'Olive / M', sellingPrice: 380, currencyName: 'HKD', coverImage: 'https://cdn/olive.jpg' },
      ],
    })

    expect(result).toMatchObject({
      id: '1',
      slug: 'thermal-gloves',
      title: 'Thermal Gloves',
      badge: 'Best Seller',
    })
    // "Black / M" and "Black / L" collapse to one swatch; size is dropped.
    expect(result.colors).toEqual([
      { name: 'Black', hex: '#1a1a1a', image: 'https://cdn/black.jpg' },
      { name: 'Olive', hex: '#5b6236', image: 'https://cdn/olive.jpg' },
    ])
  })

  it('uses a fallback hex for unknown colour names', () => {
    const result = mapBestSeller({ id: 2, productSKUInfos: [{ name: 'Mauve / M', coverImage: 'https://cdn/m.jpg' }] })
    expect(result.colors).toEqual([{ name: 'Mauve', hex: '#9ca3af', image: 'https://cdn/m.jpg' }])
  })

  it('omits colors and badge when there are no SKUs or labels', () => {
    const result = mapBestSeller({ id: 3, productName: 'Plain' })
    expect(result.colors).toBeUndefined()
    expect(result.badge).toBeUndefined()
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
