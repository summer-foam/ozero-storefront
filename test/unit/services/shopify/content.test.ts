import { describe, expect, it, vi } from 'vitest'
import {
  fetchShopifyHomeBannerMetaobjects,
  fetchShopifyHomeFeaturedCollectionMetaobjects,
  fetchShopifyHomeSupportingContentMetaobjects,
  fetchShopifySiteChrome,
} from '../../../../services/shopify/content'

describe('Shopify content service', () => {
  it('loads home banner fields from the Storefront API', async () => {
    const nodes = [{ handle: 'winter', heading: { value: 'Winter Ready' } }]
    const client = {
      query: vi.fn().mockResolvedValue({ metaobjects: { nodes } }),
    }

    const result = await fetchShopifyHomeBannerMetaobjects(client)

    expect(result).toEqual(nodes)
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('metaobjects(type: $type, first: $first)'),
      { type: 'home_banner', first: 50, country: 'US', language: 'EN' },
    )
    const query = client.query.mock.calls[0]?.[0] as string
    expect(query).toContain('heading: field(key: "heading")')
    expect(query).toContain('desktopImage: field(key: "desktop_image")')
    expect(query).toContain('... on MediaImage')
  })

  it('treats a missing metaobject connection as an empty banner list', async () => {
    const client = { query: vi.fn().mockResolvedValue({}) }

    await expect(fetchShopifyHomeBannerMetaobjects(client)).resolves.toEqual([])
  })

  it('loads featured collection references from the Storefront API', async () => {
    const nodes = [{
      handle: 'winter-gloves',
      collection: { reference: { id: 'gid://shopify/Collection/1', handle: 'winter-gloves' } },
      sortOrder: { value: '1' },
    }]
    const client = {
      query: vi.fn().mockResolvedValue({ metaobjects: { nodes } }),
    }

    const result = await fetchShopifyHomeFeaturedCollectionMetaobjects(client)

    expect(result).toEqual(nodes)
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('metaobjects(type: $type, first: $first)'),
      { type: 'home_featured_collection', first: 20, country: 'US', language: 'EN' },
    )
    const query = client.query.mock.calls[0]?.[0] as string
    expect(query).toContain('collection: field(key: "collection")')
    expect(query).toContain('... on Collection')
    expect(query).toContain('sortOrder: field(key: "sort_order")')
  })

  it('treats a missing metaobject connection as an empty featured collection list', async () => {
    const client = { query: vi.fn().mockResolvedValue({}) }

    await expect(fetchShopifyHomeFeaturedCollectionMetaobjects(client)).resolves.toEqual([])
  })

  it('loads editorial and trust item metaobjects in one Storefront query', async () => {
    const editorials = [{ handle: 'philosophy', heading: { value: 'Grip the World' } }]
    const trustItems = [{ handle: 'shipping', label: { value: 'Free Shipping' } }]
    const client = {
      query: vi.fn().mockResolvedValue({
        editorials: { nodes: editorials },
        trustItems: { nodes: trustItems },
      }),
    }

    const result = await fetchShopifyHomeSupportingContentMetaobjects(client)

    expect(result).toEqual({ editorials, trustItems })
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('editorials: metaobjects'),
      {
        country: 'US', language: 'EN',
        editorialType: 'home_editorial',
        editorialFirst: 5,
        trustItemType: 'home_trust_item',
        trustItemFirst: 20,
      },
    )
    const query = client.query.mock.calls[0]?.[0] as string
    expect(query).toContain('image: field(key: "image")')
    expect(query).toContain('trustItems: metaobjects')
    expect(query).toContain('icon: field(key: "icon")')
    expect(query).toContain('enabled: field(key: "enabled")')
  })

  it('treats missing supporting content connections as empty lists', async () => {
    const client = { query: vi.fn().mockResolvedValue({}) }

    await expect(fetchShopifyHomeSupportingContentMetaobjects(client)).resolves.toEqual({
      editorials: [],
      trustItems: [],
    })
  })

  it('loads announcements and navigation menus in one Storefront query', async () => {
    const announcements = [{ handle: 'shipping', message: { value: 'Free shipping' } }]
    const headerMenu = { handle: 'main-menu', title: 'Main menu', items: [] }
    const footerMenu = { handle: 'footer', title: 'Footer', items: [] }
    const client = {
      query: vi.fn().mockResolvedValue({
        shop: { id: 'gid://shopify/Shop/101', primaryDomain: { host: 'www.ozero.com' } },
        announcements: { nodes: announcements },
        headerMenu,
        footerMenu,
      }),
    }

    const result = await fetchShopifySiteChrome(client)

    expect(result).toEqual({
      shopId: 'gid://shopify/Shop/101',
      primaryDomainHost: 'www.ozero.com',
      announcements,
      headerMenu,
      footerMenu,
      socialLinks: [],
      newsletterPromotions: [],
      hasPublishedBlog: false,
    })
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('headerMenu: menu(handle: $headerMenuHandle)'),
      {
        country: 'US', language: 'EN',
        announcementType: 'announcement_bar',
        announcementFirst: 20,
        headerMenuHandle: 'main-menu',
        footerMenuHandle: 'footer',
        socialLinkType: 'social_link',
        socialLinkFirst: 20,
        newsletterPromotionType: 'newsletter_promotion',
        newsletterPromotionFirst: 5,
      },
    )
    const query = client.query.mock.calls[0]?.[0] as string
    expect(query).toContain('announcements: metaobjects')
    expect(query).toContain('primaryDomain')
    expect(query).toContain('footerMenu: menu(handle: $footerMenuHandle)')
    expect(query).toContain('socialLinks: metaobjects')
    expect(query).toContain('newsletterPromotions: metaobjects')
    expect(query).toContain('blogCheck: articles')
    expect(query).toContain('items {')
  })

  it('returns empty site chrome connections when Shopify has no configuration', async () => {
    const client = { query: vi.fn().mockResolvedValue({ shop: {} }) }

    await expect(fetchShopifySiteChrome(client)).resolves.toEqual({
      shopId: '',
      primaryDomainHost: '',
      announcements: [],
      headerMenu: null,
      footerMenu: null,
      socialLinks: [],
      newsletterPromotions: [],
      hasPublishedBlog: false,
    })
  })
})
