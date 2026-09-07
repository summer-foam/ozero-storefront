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
