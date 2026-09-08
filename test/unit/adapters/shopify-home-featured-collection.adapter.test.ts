import { describe, expect, it } from 'vitest'
import { mapShopifyHomeFeaturedCollections } from '../../../services/adapters/shopify-home-featured-collection.adapter'

describe('Shopify home featured collection adapter', () => {
  it('maps collection references to stable categories in configured order', () => {
    const categories = mapShopifyHomeFeaturedCollections([
      {
        handle: 'work-entry',
        collection: {
          reference: {
            id: 'gid://shopify/Collection/3',
            handle: 'work',
            title: 'Work',
            description: 'Work-ready gloves.',
            image: { url: 'https://cdn.shopify.com/work.jpg' },
          },
        },
        sortOrder: { value: '3' },
      },
      {
        handle: 'winter-entry',
        collection: {
          reference: {
            id: 'gid://shopify/Collection/1',
            handle: 'winter-gloves',
            title: 'Winter Gloves',
            description: 'Cold-weather protection.',
            image: { url: 'https://cdn.shopify.com/winter.jpg' },
          },
        },
        sortOrder: { value: '1' },
      },
    ])

    expect(categories).toEqual([
      {
        id: 'gid://shopify/Collection/1',
        slug: 'winter-gloves',
        title: 'Winter Gloves',
        description: 'Cold-weather protection.',
        image: 'https://cdn.shopify.com/winter.jpg',
      },
      {
        id: 'gid://shopify/Collection/3',
        slug: 'work',
        title: 'Work',
        description: 'Work-ready gloves.',
        image: 'https://cdn.shopify.com/work.jpg',
      },
    ])
  })

  it('drops broken and duplicate collection references', () => {
    const categories = mapShopifyHomeFeaturedCollections([
      { handle: 'broken', collection: { reference: null }, sortOrder: { value: '1' } },
      {
        handle: 'first',
        collection: {
          reference: { id: 'gid://shopify/Collection/1', handle: 'winter-gloves', title: 'Winter Gloves' },
        },
        sortOrder: { value: '2' },
      },
      {
        handle: 'duplicate',
        collection: {
          reference: { id: 'gid://shopify/Collection/1', handle: 'winter-gloves', title: 'Duplicate' },
        },
        sortOrder: { value: '3' },
      },
    ])

    expect(categories.map(category => category.slug)).toEqual(['winter-gloves'])
  })

  it('places entries without a valid sort order after configured entries', () => {
    const categories = mapShopifyHomeFeaturedCollections([
      {
        handle: 'unsorted',
        collection: {
          reference: { id: 'gid://shopify/Collection/2', handle: 'accessories', title: 'Accessories' },
        },
        sortOrder: { value: '' },
      },
      {
        handle: 'sorted',
        collection: {
          reference: { id: 'gid://shopify/Collection/1', handle: 'winter-gloves', title: 'Winter Gloves' },
        },
        sortOrder: { value: '1' },
      },
    ])

    expect(categories.map(category => category.slug)).toEqual(['winter-gloves', 'accessories'])
  })
})
