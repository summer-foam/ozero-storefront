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
