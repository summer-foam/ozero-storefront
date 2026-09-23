// @vitest-environment nuxt
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import AppFooter from '~~/components/layout/AppFooter.vue'

describe('AppFooter social links', () => {
  it('renders every configured channel as a labelled safe external link', async () => {
    const wrapper = await mountSuspended(AppFooter, {
      props: { groups: [] },
    })

    const channels = [
      ['Facebook', 'https://www.facebook.com/ozeroglove'],
      ['Instagram', 'https://www.instagram.com/ozeroglove/'],
      ['TikTok', 'https://shop.tiktok.com/us/store/ozero-gloves/7496099043367225841'],
    ] as const

    for (const [label, href] of channels) {
      const link = wrapper.get(`a[href="${href}"]`)
      expect(link.attributes()).toMatchObject({
        'aria-label': label,
        'target': '_blank',
        'rel': 'noopener noreferrer',
      })
    }
  })

  it('renders every channel from the lightweight local social icon collection', async () => {
    const wrapper = await mountSuspended(AppFooter, {
      props: { groups: [] },
    })

    const iconNames = wrapper.findAll('.footer-social-link span')
      .map(icon => icon.attributes('class'))

    expect(iconNames).toEqual(expect.arrayContaining([
      expect.stringContaining('i-ozero-social:facebook'),
      expect.stringContaining('i-ozero-social:instagram'),
      expect.stringContaining('i-ozero-social:tiktok'),
    ]))
  })
})
