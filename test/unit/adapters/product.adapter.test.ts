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

  it('maps extended detail fields from backend shape', () => {
    const raw = {
      id: 9,
      productName: 'Thermal Pro Glove',
      subTitle: 'Insulated everyday glove',
      galleryImages: ['a.jpg', 'b.jpg'],
      colorOptions: [{ id: 'black', name: 'Black', swatchColor: '#000', image: 'bk.jpg' }],
      sizeOptions: [{ id: 'm', label: 'M' }],
      skuList: [{ skuId: 's1', colorId: 'black', sizeId: 'm', price: 380, stock: 3 }],
      featureList: [{ icon: 'i-lucide-thermometer', title: 'Warm', desc: 'Stays warm' }],
      specGroups: [{ title: 'Materials', specs: [{ label: 'Shell', value: 'Nylon' }] }],
      rating: { average: 4.8, count: 126 },
    }
    const detail = mapProductDetail(raw)
    expect(detail.subtitle).toBe('Insulated everyday glove')
    expect(detail.images).toEqual(['a.jpg', 'b.jpg'])
    expect(detail.colors[0]).toEqual({ id: 'black', name: 'Black', swatch: '#000', image: 'bk.jpg' })
    expect(detail.sizes[0]).toEqual({ id: 'm', label: 'M' })
    expect(detail.variants[0]).toEqual({ skuId: 's1', colorId: 'black', sizeId: 'm', price: 380, available: true })
    expect(detail.features[0]).toEqual({ icon: 'i-lucide-thermometer', title: 'Warm', description: 'Stays warm' })
    expect(detail.specGroups[0]).toEqual({ title: 'Materials', items: [{ label: 'Shell', value: 'Nylon' }] })
    expect(detail.rating).toEqual({ average: 4.8, count: 126 })
  })

  it('defaults extended fields to safe empties', () => {
    const detail = mapProductDetail({ id: 1 })
    expect(detail.subtitle).toBe('')
    expect(detail.images).toEqual([])
    expect(detail.colors).toEqual([])
    expect(detail.sizes).toEqual([])
    expect(detail.variants).toEqual([])
    expect(detail.features).toEqual([])
    expect(detail.specGroups).toEqual([])
    expect(detail.rating).toBeUndefined()
  })
})
