import { describe, expect, it } from 'vitest'
import { mapShopifyAnnouncements } from '../../../services/adapters/shopify-announcement.adapter'

describe('mapShopifyAnnouncements', () => {
  it('filters disabled records, sorts enabled records, and maps links', () => {
    const result = mapShopifyAnnouncements([
      {
        handle: 'returns',
        message: { value: 'Free 30-day returns' },
        linkUrl: { value: '/policies/returns' },
        sortOrder: { value: '20' },
        enabled: { value: 'true' },
      },
      {
        handle: 'social',
        message: { value: 'Follow OZERO' },
        subText: { value: 'Unlock exclusive offers' },
        linkUrl: { value: 'https://instagram.com/ozero' },
        textColor: { value: '#f5f5f5' },
        sortOrder: { value: '10' },
        enabled: { value: 'true' },
      },
      {
        handle: 'disabled',
        message: { value: 'Hidden announcement' },
        sortOrder: { value: '1' },
        enabled: { value: 'false' },
      },
    ])

    expect(result).toEqual([
      {
        id: 'social',
        text: 'Follow OZERO',
        subText: 'Unlock exclusive offers',
        textColor: '#f5f5f5',
        cta: { to: 'https://instagram.com/ozero', external: true },
      },
      {
        id: 'returns',
        text: 'Free 30-day returns',
        subText: '',
        textColor: '',
        cta: { to: '/policies/returns', external: false },
      },
    ])
  })

  it('drops records without visible text and treats missing enabled as enabled', () => {
    const result = mapShopifyAnnouncements([
      { handle: 'empty', message: { value: '   ' }, enabled: { value: 'true' } },
      { handle: 'shipping', message: { value: 'Free shipping' } },
    ])

    expect(result).toEqual([{
      id: 'shipping',
      text: 'Free shipping',
      subText: '',
      textColor: '',
      cta: null,
    }])
  })
})
