import { describe, expect, it } from 'vitest'
import { mapShopifyHomeTrustItems } from '../../../services/adapters/shopify-home-trust-item.adapter'

describe('mapShopifyHomeTrustItems', () => {
  it('sorts enabled items and normalizes bare Lucide icon names', () => {
    const result = mapShopifyHomeTrustItems([
      {
        handle: 'returns',
        label: { value: 'Free Returns' },
        icon: { value: 'rotate-ccw' },
        linkUrl: { value: '/policies/returns' },
        sortOrder: { value: '2' },
        enabled: { value: 'true' },
      },
      {
        handle: 'shipping',
        label: { value: 'Free Shipping on orders USD 100+' },
        icon: { value: 'i-lucide-truck' },
        sortOrder: { value: '1' },
        enabled: { value: 'true' },
      },
    ])

    expect(result).toEqual([
      {
        id: 'shipping',
        text: 'Free Shipping on orders USD 100+',
        icon: 'i-lucide-truck',
      },
      {
        id: 'returns',
        text: 'Free Returns',
        icon: 'i-lucide-rotate-ccw',
        to: '/policies/returns',
      },
    ])
  })

  it('filters disabled or empty items and safely replaces invalid icon names', () => {
    const result = mapShopifyHomeTrustItems([
      { handle: 'disabled', label: { value: 'Hidden' }, icon: { value: 'star' }, enabled: { value: 'false' } },
      { handle: 'empty', label: { value: '  ' }, icon: { value: 'star' }, enabled: { value: 'true' } },
      { handle: 'reviews', label: { value: '4.8 from 3,200+ reviews' }, icon: { value: '<script>' }, enabled: { value: 'true' } },
    ])

    expect(result).toEqual([{
      id: 'reviews',
      text: '4.8 from 3,200+ reviews',
      icon: 'i-lucide-circle-check',
    }])
  })

  it('places items without a valid sort order after explicitly ordered items', () => {
    const result = mapShopifyHomeTrustItems([
      { handle: 'unordered', label: { value: 'Unordered' }, icon: { value: 'star' } },
      { handle: 'ordered', label: { value: 'Ordered' }, icon: { value: 'truck' }, sortOrder: { value: '1' } },
    ])

    expect(result.map(item => item.id)).toEqual(['ordered', 'unordered'])
  })
})
