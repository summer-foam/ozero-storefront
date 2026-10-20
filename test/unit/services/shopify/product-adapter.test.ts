import { describe, expect, it } from 'vitest'
import {
  mapShopifyProductCard,
  mapShopifyProductDetail,
} from '../../../../services/adapters/shopify-product.adapter'

const product = {
  id: 'gid://shopify/Product/1',
  handle: 'winter-glove',
  title: 'Winter Glove',
  description: 'Warm glove',
  descriptionHtml: '<p>Warm glove</p>',
  availableForSale: true,
  featuredImage: { url: 'https://cdn.example/cover.jpg', altText: 'Winter Glove' },
  images: { nodes: [
    { url: 'https://cdn.example/cover.jpg', altText: 'Winter Glove' },
    { url: 'https://cdn.example/back.jpg', altText: 'Back view' },
  ] },
  priceRange: { minVariantPrice: { amount: '29.00', currencyCode: 'USD' } },
  compareAtPriceRange: { minVariantPrice: { amount: '39.00', currencyCode: 'USD' } },
  options: [
    { name: 'Color', values: ['Black', 'Sand'] },
    { name: 'Size', values: ['S', 'M'] },
  ],
  variants: { nodes: [
    {
      id: 'gid://shopify/ProductVariant/1',
      title: 'Black / M',
      sku: 'WG-BLK-M',
      availableForSale: true,
      price: { amount: '29.00', currencyCode: 'USD' },
      compareAtPrice: { amount: '39.00', currencyCode: 'USD' },
      selectedOptions: [
        { name: 'Color', value: 'Black' },
        { name: 'Size', value: 'M' },
      ],
      image: { url: 'https://cdn.example/black.jpg', altText: 'Black' },
    },
  ] },
}

describe('Shopify product adapter', () => {
  it('separates explanation images and hides other colour hero images while preserving shared shots', () => {
    const black = product.variants.nodes[0]!
    const sand = { ...black, id: 'gid://shopify/ProductVariant/2', selectedOptions: [{ name: 'Color', value: 'Sand' }], image: { url: 'https://cdn.example/sand.jpg' } }
    const detail = mapShopifyProductDetail({ ...product,
      images: { nodes: [black.image, sand.image, { url: 'https://cdn.example/lifestyle.jpg' }, { url: 'https://cdn.example/size.jpg' }] },
      variants: { nodes: [black, sand] },
      detailImages: { references: { nodes: [{ image: { url: 'https://cdn.example/size.jpg', altText: 'Sizing', width: 1200, height: 800 } }] } },
    })
    expect(detail.galleryImagesByColor?.Black).toEqual(['https://cdn.example/black.jpg', 'https://cdn.example/lifestyle.jpg'])
    expect(detail.galleryImagesByColor?.Sand).toEqual(['https://cdn.example/sand.jpg', 'https://cdn.example/lifestyle.jpg'])
    expect(detail.detailImages).toEqual([{ url: 'https://cdn.example/size.jpg', alt: 'Sizing', width: 1200, height: 800 }])
    expect(detail.images).not.toContain('https://cdn.example/size.jpg')
  })

  it('preserves safe description images separately without rendering executable HTML or duplicates', () => {
    const detail = mapShopifyProductDetail({ ...product, descriptionHtml: '<p>Details</p><img src="https://cdn.example/size.jpg" alt="Size chart"><img src="javascript:alert(1)"><script><img src="https://cdn.example/hidden.jpg"></script><img src="https://cdn.example/size.jpg">' })
    expect(detail.detailImages).toEqual([{ url: 'https://cdn.example/size.jpg', alt: 'Size chart' }])
    expect(detail.descriptionHtml).not.toContain('<img')
    expect(detail.descriptionHtml).not.toContain('<script')
  })
  it('excludes retired photography without deleting it or treating it as detail content', () => {
    const detail = mapShopifyProductDetail({ ...product,
      excludedGalleryImages: { references: { nodes: [{ image: product.images.nodes[1] }] } },
    })
    expect(detail.images).toEqual(['https://cdn.example/cover.jpg'])
    expect(detail.detailImages).toEqual([])
  })
  it('shares an image linked to multiple colours and keeps canonical gallery keys after translation', () => {
    const first = product.variants.nodes[0]!
    const second = { ...first, id: 'gid://shopify/ProductVariant/2', selectedOptions: [{ name: 'Color', value: 'Sand' }] }
    const source = { ...product, images: { nodes: [first.image] }, variants: { nodes: [first, second] } }
    const translated = { ...source, variants: { nodes: [
      { ...first, selectedOptions: [{ name: '色', value: '黒' }] },
      { ...second, selectedOptions: [{ name: '色', value: '砂' }] },
    ] } }
    expect(mapShopifyProductDetail(translated, source).galleryImagesByColor).toEqual({
      Black: ['https://cdn.example/black.jpg'], Sand: ['https://cdn.example/black.jpg'],
    })
  })
  it('keeps exact variant photography and uses canonical color identity for translated swatches', () => {
    const localized = { ...product, variants: { nodes: product.variants.nodes.map(variant => ({
      ...variant, selectedOptions: [{ name: '色', value: '黒' }, { name: 'サイズ', value: 'M' }],
    })) } }
    const detail = mapShopifyProductDetail(localized, product)
    expect(detail.variants[0]).toMatchObject({ colorId: 'Black', image: 'https://cdn.example/black.jpg' })
    expect(detail.colors[0]).toEqual({ id: 'Black', name: '黒', swatch: '#1a1a1a', image: 'https://cdn.example/black.jpg' })
    expect(detail.colors[1]).toEqual({ id: 'Sand', name: 'Sand', swatch: '#d2b48c' })
  })
  it('prefers configured Shopify colors over name fallbacks', () => {
    const detail = mapShopifyProductDetail({ ...product, options: [
      { name: 'Color', values: ['Black', 'Sand'], optionValues: [
        { name: 'Sand', swatch: { color: '#bb9977' } },
        { name: 'Black', swatch: { color: '#121212' } },
      ] },
    ] })
    expect(detail.colors.map(color => color.swatch)).toEqual(['#121212', '#bb9977'])
  })
  it('maps unconfigured English and Chinese colors and leaves unknown names unset', () => {
    const detail = mapShopifyProductDetail({ ...product, options: [
      { name: 'Color', values: [' Yellow ', '黑色', 'Light Blue', '黑灰色', '浅紫色', 'Custom Pattern', 'constructor'], optionValues: [{ name: '黑色', swatch: null }] },
    ] })
    expect(detail.colors.map(color => color.swatch)).toEqual(['#f2c230', '#1a1a1a', '#add8e6', '#454545', '#c4a5de', undefined, undefined])
  })
  it('maps a localized Shopify product into the stable product-card contract', () => {
    expect(mapShopifyProductCard(product)).toEqual({
      id: 'gid://shopify/Product/1',
      slug: 'winter-glove',
      title: 'Winter Glove',
      image: 'https://cdn.example/cover.jpg',
      price: 29,
      originalPrice: 39,
      currency: 'USD',
      available: true,
      quickAdd: {
        skuId: 'gid://shopify/ProductVariant/1',
        variant: 'Black / M',
      },
    })
  })

  it('maps options and selected variant values for the existing purchase UI', () => {
    expect(mapShopifyProductDetail(product)).toMatchObject({
      id: 'gid://shopify/Product/1',
      description: 'Warm glove',
      images: [
        'https://cdn.example/cover.jpg',
        'https://cdn.example/back.jpg',
      ],
      colors: [{ id: 'Black', name: 'Black' }, { id: 'Sand', name: 'Sand' }],
      sizes: [{ id: 'S', label: 'S' }, { id: 'M', label: 'M' }],
      variants: [{
        skuId: 'gid://shopify/ProductVariant/1',
        colorId: 'Black',
        sizeId: 'M',
        price: 29,
        originalPrice: 39,
        available: true,
      }],
    })
  })
})
