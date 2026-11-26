// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSiteChrome } from '../../../composables/useSiteChrome'

const siteChromeMocks = vi.hoisted(() => ({
  getShopifySiteChrome: vi.fn(),
}))

mockNuxtImport('useRuntimeConfig', () => () => ({
  app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' },
  public: {
    useMock: false,
    defaultCurrency: 'USD',
    siteUrl: 'https://www.ozero.com',
    'seo-utils': {
      canonicalQueryWhitelist: [],
      canonicalLowercase: true,
      tagPriority: 'low',
      separator: '',
      titleSeparator: '',
    },
  },
}))

vi.mock('~~/services/api/shopify-content', async (importOriginal) => {
  const original = await importOriginal<typeof import('~~/services/api/shopify-content')>()
  return { ...original, getShopifySiteChrome: siteChromeMocks.getShopifySiteChrome }
})

describe('useSiteChrome', () => {
  const fallbackHeaderLinks = [
    ['Sport', '/collections/sport'],
    ['Winter', '/collections/winter-gloves'],
    ['Work', '/collections/work'],
    ['Beanie & Scarf', '/collections/beanie-scarf'],
  ]

  beforeEach(async () => {
    siteChromeMocks.getShopifySiteChrome.mockReset().mockResolvedValue({
      announcements: [{ id: 'shipping', text: 'Shopify shipping', subText: '', textColor: '', cta: null }],
      headerLinks: [{ id: 'all', label: 'Shop all', to: '/collections/all', external: false, children: [], accent: false }],
      footerGroups: [{
        id: 'help',
        title: 'Help',
        links: [{ id: 'faq', label: 'FAQ', to: '/faq', external: false, children: [], accent: false }],
      }],
      socialLinks: [{ id: 'ig', label: 'Instagram', href: 'https://instagram.com/ozero', icon: 'i-ozero-social-instagram' }],
      newsletterPromotion: {
        enabled: true,
        offer: { code: 'WELCOME10', label: '10% off', terms: 'First order only.', autoExchange: false },
      },
      hasPublishedBlog: false,
    })
    await clearNuxtData('site-chrome:US:en-US:USD')
  })

  it('exposes Shopify announcements, main menu navigation, social links, and newsletter promotion', async () => {
    const chrome = await useSiteChrome()

    expect(chrome.announcements.value[0]?.text).toBe('Shopify shipping')
    expect(chrome.headerLinks.value.map(({ label, to }) => [label, to])).toEqual([['Shop all', '/collections/all']])
    expect(chrome.footerGroups.value[0]?.title).toBe('Help')
    expect(chrome.socialLinks.value).toEqual([
      { id: 'ig', label: 'Instagram', href: 'https://instagram.com/ozero', icon: 'i-ozero-social-instagram' },
    ])
    expect(chrome.newsletterPromotion.value.enabled).toBe(true)
    expect(chrome.newsletterPromotion.value.offer.code).toBe('WELCOME10')
  })

  it('hides Shopify blog links when no articles are published and shows them when published', async () => {
    const blog = { id: 'blog', label: 'Blog', to: '/ja/blogs/news', external: false, children: [], accent: false }
    const shop = { id: 'shop', label: 'Shop', to: '/collections/all', external: false, children: [blog], accent: false }
    siteChromeMocks.getShopifySiteChrome.mockResolvedValue({
      announcements: [{ id: 'blog', text: 'Read more', subText: '', textColor: '', cta: { to: '/blog', external: false } }],
      headerLinks: [blog, shop],
      footerGroups: [{ id: 'blog', title: 'Blog', links: [blog] }],
      hasPublishedBlog: false,
    })
    const hidden = await useSiteChrome()

    expect(hidden.announcements.value).toEqual([])
    expect(hidden.headerLinks.value).toEqual([{ ...shop, children: [] }])
    expect(hidden.footerGroups.value).toEqual([])

    siteChromeMocks.getShopifySiteChrome.mockResolvedValue({
      announcements: [{ id: 'blog', text: 'Read more', subText: '', textColor: '', cta: { to: '/blog', external: false } }],
      headerLinks: [blog, shop],
      footerGroups: [{ id: 'blog', title: 'Blog', links: [blog] }],
      hasPublishedBlog: true,
    })
    await clearNuxtData('site-chrome:US:en-US:USD')
    const visible = await useSiteChrome()

    expect(visible.announcements.value).toHaveLength(1)
    expect(visible.headerLinks.value.map(item => item.id)).toEqual(['blog', 'shop'])
    expect(visible.footerGroups.value).toHaveLength(1)
  })

  it('falls back per section when Shopify returns empty content', async () => {
    siteChromeMocks.getShopifySiteChrome.mockResolvedValue({
      announcements: [],
      headerLinks: [],
      footerGroups: [],
      socialLinks: [],
      hasPublishedBlog: false,
    })
    await clearNuxtData('site-chrome:US:en-US:USD')

    const chrome = await useSiteChrome()

    expect(chrome.announcements.value.map(item => item.id)).toEqual(['returns'])
    expect(chrome.headerLinks.value.map(({ label, to }) => [label, to])).toEqual(fallbackHeaderLinks)
    expect(chrome.footerGroups.value.map(group => group.title)).toEqual(['Shop', 'Help', 'Company'])
    expect(chrome.socialLinks.value.length).toBeGreaterThan(0)
  })

  it('keeps the layout available when the Shopify request fails', async () => {
    siteChromeMocks.getShopifySiteChrome.mockRejectedValue(new Error('Shopify unavailable'))
    await clearNuxtData('site-chrome:US:en-US:USD')

    const chrome = await useSiteChrome()

    expect(chrome.announcements.value.map(item => item.id)).toEqual(['returns'])
    expect(chrome.headerLinks.value.map(({ label, to }) => [label, to])).toEqual(fallbackHeaderLinks)
    expect(chrome.footerGroups.value).not.toHaveLength(0)
    expect(chrome.socialLinks.value.length).toBeGreaterThan(0)
    expect(chrome.newsletterPromotion.value.enabled).toBe(false)
    expect(chrome.headerLinks.value.some(item => item.to === '/blog')).toBe(false)
    expect(chrome.footerGroups.value.flatMap(group => group.links).some(item => item.to === '/blog')).toBe(false)
    expect(chrome.announcements.value.some(item => item.cta?.to === '/blog')).toBe(false)
    expect(chrome.error.value?.message).toBe('Shopify unavailable')
  })
})
