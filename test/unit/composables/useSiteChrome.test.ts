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
  const expectedHeaderLinks = [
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
    })
    await clearNuxtData('site-chrome:US:en-US:USD')
  })

  it('exposes Shopify announcements and the fixed collection navigation', async () => {
    const chrome = await useSiteChrome()

    expect(chrome.announcements.value[0]?.text).toBe('Shopify shipping')
    expect(chrome.headerLinks.value.map(({ label, to }) => [label, to])).toEqual(expectedHeaderLinks)
    expect(chrome.footerGroups.value[0]?.title).toBe('Help')
  })

  it('hides Shopify blog links before exposing menus to the layout', async () => {
    const blog = { id: 'blog', label: 'Blog', to: '/ja/blogs/news', external: false, children: [], accent: false }
    const shop = { id: 'shop', label: 'Shop', to: '/collections/all', external: false, children: [blog], accent: false }
    siteChromeMocks.getShopifySiteChrome.mockResolvedValue({
      announcements: [{ id: 'blog', text: 'Read more', subText: '', textColor: '', cta: { to: '/blog', external: false } }],
      headerLinks: [blog, shop],
      footerGroups: [{ id: 'blog', title: 'Blog', links: [blog] }],
    })
    const chrome = await useSiteChrome()

    expect(chrome.announcements.value).toEqual([])
    expect(chrome.headerLinks.value.map(({ label, to }) => [label, to])).toEqual(expectedHeaderLinks)
    expect(chrome.footerGroups.value).toEqual([])
  })

  it('falls back per section when Shopify returns empty content', async () => {
    siteChromeMocks.getShopifySiteChrome.mockResolvedValue({
      announcements: [],
      headerLinks: [{ id: 'new', label: 'New', to: '/collections/new', external: false, children: [], accent: false }],
      footerGroups: [],
    })
    await clearNuxtData('site-chrome:US:en-US:USD')

    const chrome = await useSiteChrome()

    expect(chrome.announcements.value.map(item => item.id)).toEqual(['returns'])
    expect(chrome.headerLinks.value.map(({ label, to }) => [label, to])).toEqual(expectedHeaderLinks)
    expect(chrome.footerGroups.value.map(group => group.title)).toEqual(['Shop', 'Help', 'Company'])
  })

  it('keeps the layout available when the Shopify request fails', async () => {
    siteChromeMocks.getShopifySiteChrome.mockRejectedValue(new Error('Shopify unavailable'))
    await clearNuxtData('site-chrome:US:en-US:USD')

    const chrome = await useSiteChrome()

    expect(chrome.announcements.value.map(item => item.id)).toEqual(['returns'])
    expect(chrome.headerLinks.value.map(({ label, to }) => [label, to])).toEqual(expectedHeaderLinks)
    expect(chrome.footerGroups.value).not.toHaveLength(0)
    expect(chrome.headerLinks.value.some(item => item.to === '/blog')).toBe(false)
    expect(chrome.footerGroups.value.flatMap(group => group.links).some(item => item.to === '/blog')).toBe(false)
    expect(chrome.announcements.value.some(item => item.cta?.to === '/blog')).toBe(false)
    expect(chrome.error.value?.message).toBe('Shopify unavailable')
  })
})
