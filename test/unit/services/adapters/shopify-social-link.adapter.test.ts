import { describe, expect, it } from 'vitest'
import { mapShopifySocialLinks } from '../../../../services/adapters/shopify-social-link.adapter'

describe('mapShopifySocialLinks', () => {
  it('maps enabled https social links sorted by sortOrder and resolves platform icons', () => {
    const links = mapShopifySocialLinks([
      {
        handle: 'tt',
        platform: { value: 'tiktok' },
        label: { value: 'OZERO TikTok' },
        url: { value: 'https://www.tiktok.com/@ozero' },
        sortOrder: { value: '3' },
        enabled: { value: 'true' },
      },
      {
        handle: 'ig',
        platform: { value: 'instagram' },
        label: { value: '' },
        url: { value: 'https://www.instagram.com/ozeroglove/' },
        sortOrder: { value: '1' },
      },
      {
        handle: 'yt',
        platform: { value: 'youtube' },
        label: { value: 'YouTube' },
        url: { value: 'https://youtube.com/@ozero' },
        sortOrder: { value: '2' },
      },
    ])

    expect(links).toEqual([
      { id: 'ig', label: 'Instagram', href: 'https://www.instagram.com/ozeroglove/', icon: 'i-ozero-social-instagram' },
      { id: 'yt', label: 'YouTube', href: 'https://youtube.com/@ozero', icon: 'i-lucide-youtube' },
      { id: 'tt', label: 'OZERO TikTok', href: 'https://www.tiktok.com/@ozero', icon: 'i-ozero-social-tiktok' },
    ])
  })

  it('skips disabled entries, unsafe schemes, credentials, and unknown blank labels', () => {
    const links = mapShopifySocialLinks([
      { handle: 'disabled', platform: { value: 'facebook' }, url: { value: 'https://facebook.com/ozero' }, enabled: { value: 'false' } },
      { handle: 'http', platform: { value: 'facebook' }, url: { value: 'http://facebook.com/ozero' } },
      { handle: 'js', platform: { value: 'facebook' }, url: { value: 'javascript:alert(1)' } },
      { handle: 'creds', platform: { value: 'facebook' }, url: { value: 'https://user:pass@facebook.com/ozero' } },
      { handle: 'custom', platform: { value: 'threads' }, label: { value: 'Threads' }, url: { value: 'https://threads.net/@ozero' } },
    ])

    expect(links).toEqual([
      { id: 'custom', label: 'Threads', href: 'https://threads.net/@ozero', icon: 'i-lucide-globe' },
    ])
  })
})
