import { describe, expect, it } from 'vitest'
import { mapShopifyFooterGroups, mapShopifyMenuLinks } from '../../../services/adapters/shopify-menu.adapter'

describe('Shopify menu adapters', () => {
  it('normalizes Shopify-hosted URLs while preserving external destinations', () => {
    const result = mapShopifyMenuLinks([
      {
        id: 'women',
        title: 'Women',
        url: 'https://gv1j1n-cf.myshopify.com/collections/women?sort_by=best-selling',
        type: 'COLLECTION',
        items: [],
      },
      {
        id: 'journal',
        title: 'Journal',
        url: 'https://journal.example.com',
        type: 'HTTP',
        items: [],
      },
    ], ['gv1j1n-cf.myshopify.com'])

    expect(result).toEqual([
      {
        id: 'women',
        label: 'Women',
        to: '/collections/women?sort_by=best-selling',
        external: false,
        children: [],
        accent: false,
      },
      {
        id: 'journal',
        label: 'Journal',
        to: 'https://journal.example.com/',
        external: true,
        children: [],
        accent: false,
      },
    ])
  })

  it('maps nested footer menu items into titled groups and removes empty groups', () => {
    const groups = mapShopifyFooterGroups({
      items: [
        {
          id: 'shop',
          title: 'Shop',
          url: '#',
          type: 'HTTP',
          items: [
            { id: 'winter', title: 'Winter Gloves', url: '/collections/winter-gloves', type: 'COLLECTION' },
            { id: 'sale', title: 'Sale', url: '/collections/sale', type: 'COLLECTION' },
          ],
        },
        { id: 'empty', title: 'Empty', url: '#', type: 'HTTP', items: [] },
      ],
    }, [])

    expect(groups).toEqual([{
      id: 'shop',
      title: 'Shop',
      links: [
        {
          id: 'winter',
          label: 'Winter Gloves',
          to: '/collections/winter-gloves',
          external: false,
          children: [],
          accent: false,
        },
        {
          id: 'sale',
          label: 'Sale',
          to: '/collections/sale',
          external: false,
          children: [],
          accent: true,
        },
      ],
    }])
  })

  it('removes Shopify locale prefixes before Nuxt localizes headless routes', () => {
    const result = mapShopifyMenuLinks([
      { id: 'women', title: 'Women', url: '/zh/collections/women?sort_by=best-selling', type: 'HTTP' },
      { id: 'blog', title: 'Blog', url: '/zh/blog', type: 'HTTP' },
      { id: 'campaign', title: 'Campaign', url: '/us/summer', type: 'HTTP' },
    ], [])

    expect(result.map(item => item.to)).toEqual([
      '/collections/women?sort_by=best-selling',
      '/blog',
      '/us/summer',
    ])
  })

  it('drops menu items with blank labels or unusable URLs', () => {
    expect(mapShopifyMenuLinks([
      { id: 'blank-label', title: ' ', url: '/collections/all', type: 'COLLECTION' },
      { id: 'blank-url', title: 'All', url: ' ', type: 'COLLECTION' },
      { id: 'valid', title: 'All', url: '/collections/all', type: 'COLLECTION' },
    ], [])).toHaveLength(1)
  })
})
