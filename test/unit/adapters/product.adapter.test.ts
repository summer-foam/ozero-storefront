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
      available: true,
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
      available: true,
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
      available: true,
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

  it('marks a card available when any SKU has stock', () => {
    const result = mapProductCard({
      id: 1,
      productSKUInfos: [
        { stockQuantity: 0 },
        { stockQuantity: 4 },
      ],
    })

    expect(result.available).toBe(true)
  })

  it('marks a card unavailable when every SKU is sold out', () => {
    const result = mapProductCard({
      id: 1,
      productSKUInfos: [
        { stockQuantity: 0 },
        { stock: 0 },
      ],
    })

    expect(result.available).toBe(false)
  })

  it('exposes quick-add data only for a single purchasable SKU', () => {
    const single = mapProductCard({
      id: 1,
      productName: 'Single SKU Glove',
      productSKUInfos: [
        { id: 101, name: 'Default', sellingPrice: 49, stockQuantity: 3 },
      ],
    })
    const multiple = mapProductCard({
      id: 2,
      productSKUInfos: [
        { id: 201, name: 'Small', stockQuantity: 2 },
        { id: 202, name: 'Large', stockQuantity: 2 },
      ],
    })

    expect(single.quickAdd).toEqual({ skuId: '101', variant: 'Default', maxQuantity: 3 })
    expect(multiple.quickAdd).toBeUndefined()
  })

  it('requires option selection when a multi-SKU product has only one SKU in stock', () => {
    const result = mapProductCard({
      id: 3,
      productSKUInfos: [
        { id: 301, name: 'Small', stockQuantity: 0 },
        { id: 302, name: 'Large', stockQuantity: 2 },
      ],
    })

    expect(result.available).toBe(true)
    expect(result.quickAdd).toBeUndefined()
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
    expect(detail.variants[0]).toEqual({ skuId: 's1', colorId: 'black', sizeId: 'm', price: 380, maxQuantity: 3, available: true })
    expect(detail.features[0]).toEqual({ icon: 'i-lucide-thermometer', title: 'Warm', description: 'Stays warm' })
    expect(detail.specGroups[0]).toEqual({ title: 'Materials', items: [{ label: 'Shell', value: 'Nylon' }] })
    expect(detail.rating).toEqual({ average: 4.8, count: 126 })
  })

  it('maps category metadata for PDP breadcrumbs', () => {
    const detail = mapProductDetail({
      id: 11,
      productName: 'Men Thermal Glove',
      categoryName: 'Men',
      categoryKeyName: 'men',
    })

    expect(detail.category).toEqual({ title: 'Men', slug: 'men' })
  })

  it('maps backend review summary into the stable rating field', () => {
    const detail = mapProductDetail({
      id: 12,
      productName: 'Review Glove',
      review: { avgRatings: '4.7', avgStarsNum: 4.7, reviewCount: 88 },
    })

    expect(detail.rating).toEqual({ average: 4.7, count: 88 })
  })

  it('maps live productSKUInfos and spec value maps into selectable variants', () => {
    const raw = {
      id: 10,
      productName: 'Live Detail Glove',
      productSKUInfos: [
        {
          id: 101,
          name: 'Black / M',
          sellingPrice: 380,
          originalPrice: 480,
          stockQuantity: 5,
          discountPercentage: 21,
          discountAmount: 100,
          currencyName: 'HKD',
          coverImage: 'black.jpg',
        },
        {
          id: 102,
          name: 'Black / L',
          sellingPrice: 400,
          originalPrice: 400,
          stockQuantity: 0,
          currencyName: 'HKD',
          coverImage: 'black-l.jpg',
        },
      ],
      productSKUSpecValues: [
        { skuId: 101, specValueIds: { Color: 1, Size: 6 } },
        { skuId: 102, specValueIds: { Color: 1, Size: 7 } },
      ],
      productSKUSpecs: [
        { name: 'Color', specValues: [{ id: 1, name: 'Black', value: '#000000', sort: 0 }] },
        {
          name: 'Size',
          specValues: [
            { id: 6, name: 'M', value: 'M', sort: 0 },
            { id: 7, name: 'L', value: 'L', sort: 1 },
          ],
        },
      ],
    }

    const detail = mapProductDetail(raw)

    expect(detail.colors).toEqual([{ id: '1', name: 'Black', swatch: '#000000', image: undefined }])
    expect(detail.sizes).toEqual([
      { id: '6', label: 'M' },
      { id: '7', label: 'L' },
    ])
    expect(detail.variants).toEqual([
      {
        skuId: '101',
        colorId: '1',
        sizeId: '6',
        price: 380,
        originalPrice: 480,
        discountPercentage: 21,
        discountAmount: 100,
        maxQuantity: 5,
        available: true,
      },
      {
        skuId: '102',
        colorId: '1',
        sizeId: '7',
        price: 400,
        maxQuantity: 0,
        available: false,
      },
    ])
  })

  it('maps the Tarbo PDP response shape, including detail specs and videos', () => {
    const detail = mapProductDetail({
      id: 501,
      keyName: 'tarbo-glove',
      productName: 'Tarbo Glove',
      subtitle: 'A production subtitle',
      categoryName: 'Winter Gloves',
      categoryKeyName: 'winter-gloves',
      productSKUInfos: [{
        id: 801,
        name: 'Black / M',
        sellingPrice: 39,
        originalPrice: 49,
        stockQuantity: 4,
        currencyName: 'USD',
        coverImage: 'cover.jpg',
        images: [{ url: 'detail.jpg', maxUrl: 'detail-large.jpg' }],
      }],
      productSKUSpecValues: [{ skuId: 801, specValueIds: { Color: '#000000', Size: 'M' } }],
      productSKUSpecs: [
        { name: 'Color', specValues: [{ id: 11, name: 'Black', value: '#000000', sort: 0 }] },
        { name: 'Size', specValues: [{ id: 21, name: 'M', value: 'M', sort: 0 }] },
      ],
      detailInfo: {
        description: 'Short production description',
        fiveDescription: 'Warm\nWind resistant',
        specificationsDictionary: [
          { parameter: 'Shell', value: 'Nylon' },
        ],
      },
      review: { avgRatings: '4.8', avgStarsNum: 4.8, reviewCount: 12 },
      videoModels: [{ id: 901, title: 'Product story', isCover: true, coverImg: 'video-cover.jpg', url: 'story.mp4' }],
      videoVMs: [{ id: 902, productId: 501, coverImgPC: 'creator-cover.jpg', coverImgWAP: 'creator-cover-mobile.jpg', url: 'creator.mp4', durationSeconds: 15, celebrityName: 'Ava', pinned: true, sort: 1 }],
    })

    expect(detail.subtitle).toBe('A production subtitle')
    expect(detail.images).toEqual(['cover.jpg', 'detail-large.jpg'])
    expect(detail.colors).toEqual([{ id: '11', name: 'Black', swatch: '#000000', image: undefined }])
    expect(detail.sizes).toEqual([{ id: '21', label: 'M' }])
    expect(detail.variants[0]).toMatchObject({ skuId: '801', colorId: '11', sizeId: '21', price: 39, available: true })
    expect(detail.description).toBe('Short production description')
    expect(detail.features).toEqual([
      { icon: 'i-lucide-circle-check', title: 'Product details', description: 'Warm\nWind resistant' },
    ])
    expect(detail.specGroups).toEqual([{ title: 'Specifications', items: [{ label: 'Shell', value: 'Nylon' }] }])
    expect(detail.rating).toEqual({ average: 4.8, count: 12 })
    expect(detail.videos).toEqual([
      { id: '901', title: 'Product story', coverImage: 'video-cover.jpg', url: 'story.mp4', isCover: true },
      { id: '902', title: 'Ava', coverImage: 'creator-cover.jpg', url: 'creator.mp4', durationSeconds: 15, celebrityName: 'Ava', celebrityMessage: '', pinned: true },
    ])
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
    expect(detail.videos).toEqual([])
  })
})
