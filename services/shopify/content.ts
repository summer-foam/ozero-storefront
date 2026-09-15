import { resolveStorefrontContext } from '~~/config/storefront-markets'
import type { ShopifyCatalogContext } from '~~/services/api/shopify'

export function contentContext(context: ShopifyCatalogContext = {}) {
  const market = resolveStorefrontContext(context)
  return { country: market.countryCode, language: market.shopifyLanguage }
}

import type { StorefrontGraphqlClient } from './storefront.client'
import type { ShopifyCollectionSummary } from '~~/services/adapters/shopify-collection.adapter'

export interface ShopifyMetaobjectTextField {
  value?: string | null
}

export interface ShopifyMetaobjectImageField extends ShopifyMetaobjectTextField {
  reference?: {
    image?: {
      url?: string | null
      altText?: string | null
    } | null
  } | null
}

export interface ShopifyHomeBannerMetaobject {
  handle?: string | null
  eyebrow?: ShopifyMetaobjectTextField | null
  heading?: ShopifyMetaobjectTextField | null
  description?: ShopifyMetaobjectTextField | null
  desktopImage?: ShopifyMetaobjectImageField | null
  primaryButtonLabel?: ShopifyMetaobjectTextField | null
  primaryButtonUrl?: ShopifyMetaobjectTextField | null
  secondaryButtonLabel?: ShopifyMetaobjectTextField | null
  secondaryButtonUrl?: ShopifyMetaobjectTextField | null
  sortOrder?: ShopifyMetaobjectTextField | null
}

export interface ShopifyHomeFeaturedCollectionMetaobject {
  handle?: string | null
  collection?: {
    reference?: ShopifyCollectionSummary | null
  } | null
  sortOrder?: ShopifyMetaobjectTextField | null
}

export interface ShopifyHomeEditorialMetaobject {
  handle?: string | null
  eyebrow?: ShopifyMetaobjectTextField | null
  heading?: ShopifyMetaobjectTextField | null
  body?: ShopifyMetaobjectTextField | null
  image?: ShopifyMetaobjectImageField | null
  imageAlt?: ShopifyMetaobjectTextField | null
  buttonLabel?: ShopifyMetaobjectTextField | null
  buttonUrl?: ShopifyMetaobjectTextField | null
}

export interface ShopifyHomeTrustItemMetaobject {
  handle?: string | null
  label?: ShopifyMetaobjectTextField | null
  icon?: ShopifyMetaobjectTextField | null
  linkUrl?: ShopifyMetaobjectTextField | null
  sortOrder?: ShopifyMetaobjectTextField | null
  enabled?: ShopifyMetaobjectTextField | null
}

export interface ShopifyAnnouncementMetaobject {
  handle?: string | null
  message?: ShopifyMetaobjectTextField | null
  subText?: ShopifyMetaobjectTextField | null
  linkUrl?: ShopifyMetaobjectTextField | null
  textColor?: ShopifyMetaobjectTextField | null
  sortOrder?: ShopifyMetaobjectTextField | null
  enabled?: ShopifyMetaobjectTextField | null
}

export interface ShopifyMenuItem {
  id?: string | null
  title?: string | null
  url?: string | null
  type?: string | null
  items?: ShopifyMenuItem[] | null
}

export interface ShopifyMenu {
  handle?: string | null
  title?: string | null
  items?: ShopifyMenuItem[] | null
}

interface ShopifyHomeBannerPayload {
  metaobjects?: {
    nodes?: ShopifyHomeBannerMetaobject[] | null
  } | null
}

interface ShopifyHomeFeaturedCollectionPayload {
  metaobjects?: {
    nodes?: ShopifyHomeFeaturedCollectionMetaobject[] | null
  } | null
}

interface ShopifyHomeSupportingContentPayload {
  editorials?: {
    nodes?: ShopifyHomeEditorialMetaobject[] | null
  } | null
  trustItems?: {
    nodes?: ShopifyHomeTrustItemMetaobject[] | null
  } | null
}

interface ShopifySiteChromePayload {
  shop?: { primaryDomain?: { host?: string | null } | null } | null
  announcements?: { nodes?: ShopifyAnnouncementMetaobject[] | null } | null
  headerMenu?: ShopifyMenu | null
  footerMenu?: ShopifyMenu | null
}

const HOME_BANNERS_QUERY = `query HomeBanners($type: String!, $first: Int!, $country: CountryCode!, $language: LanguageCode!) @inContext(country: $country, language: $language) {
  metaobjects(type: $type, first: $first) {
    nodes {
      handle
      eyebrow: field(key: "eyebrow") { value }
      heading: field(key: "heading") { value }
      description: field(key: "description") { value }
      desktopImage: field(key: "desktop_image") {
        reference {
          ... on MediaImage { image { url } }
        }
      }
      primaryButtonLabel: field(key: "primary_button_label") { value }
      primaryButtonUrl: field(key: "primary_button_url") { value }
      secondaryButtonLabel: field(key: "secondary_button_label") { value }
      secondaryButtonUrl: field(key: "secondary_button_url") { value }
      sortOrder: field(key: "sort_order") { value }
    }
  }
}`

const HOME_FEATURED_COLLECTIONS_QUERY = `query HomeFeaturedCollections($type: String!, $first: Int!, $country: CountryCode!, $language: LanguageCode!) @inContext(country: $country, language: $language) {
  metaobjects(type: $type, first: $first) {
    nodes {
      handle
      collection: field(key: "collection") {
        reference {
          ... on Collection {
            id
            handle
            title
            description
            image { url altText }
          }
        }
      }
      sortOrder: field(key: "sort_order") { value }
    }
  }
}`

const HOME_SUPPORTING_CONTENT_QUERY = `query HomeSupportingContent(
  $editorialType: String!
  $editorialFirst: Int!
  $trustItemType: String!
  $trustItemFirst: Int!
  $country: CountryCode!
  $language: LanguageCode!
) @inContext(country: $country, language: $language) {
  editorials: metaobjects(type: $editorialType, first: $editorialFirst) {
    nodes {
      handle
      eyebrow: field(key: "eyebrow") { value }
      heading: field(key: "heading") { value }
      body: field(key: "body") { value }
      image: field(key: "image") {
        reference {
          ... on MediaImage { image { url altText } }
        }
      }
      imageAlt: field(key: "image_alt") { value }
      buttonLabel: field(key: "button_label") { value }
      buttonUrl: field(key: "button_url") { value }
    }
  }
  trustItems: metaobjects(type: $trustItemType, first: $trustItemFirst) {
    nodes {
      handle
      label: field(key: "label") { value }
      icon: field(key: "icon") { value }
      linkUrl: field(key: "link_url") { value }
      sortOrder: field(key: "sort_order") { value }
      enabled: field(key: "enabled") { value }
    }
  }
}`

const SITE_CHROME_QUERY = `query SiteChrome(
  $announcementType: String!
  $announcementFirst: Int!
  $headerMenuHandle: String!
  $footerMenuHandle: String!
  $country: CountryCode!
  $language: LanguageCode!
) @inContext(country: $country, language: $language) {
  shop { primaryDomain { host } }
  announcements: metaobjects(type: $announcementType, first: $announcementFirst) {
    nodes {
      handle
      message: field(key: "message") { value }
      subText: field(key: "sub_text") { value }
      linkUrl: field(key: "link_url") { value }
      textColor: field(key: "text_color") { value }
      sortOrder: field(key: "sort_order") { value }
      enabled: field(key: "enabled") { value }
    }
  }
  headerMenu: menu(handle: $headerMenuHandle) {
    handle
    title
    items {
      id
      title
      url
      type
      items { id title url type }
    }
  }
  footerMenu: menu(handle: $footerMenuHandle) {
    handle
    title
    items {
      id
      title
      url
      type
      items { id title url type }
    }
  }
}`

export async function fetchShopifyHomeBannerMetaobjects(
  client: StorefrontGraphqlClient,
  context: ShopifyCatalogContext = {},
): Promise<ShopifyHomeBannerMetaobject[]> {
  const payload = await client.query<ShopifyHomeBannerPayload>(HOME_BANNERS_QUERY, {
    ...contentContext(context),
    type: 'home_banner',
    first: 50,
  })

  return payload.metaobjects?.nodes ?? []
}

export async function fetchShopifyHomeFeaturedCollectionMetaobjects(
  client: StorefrontGraphqlClient,
  context: ShopifyCatalogContext = {},
): Promise<ShopifyHomeFeaturedCollectionMetaobject[]> {
  const payload = await client.query<ShopifyHomeFeaturedCollectionPayload>(HOME_FEATURED_COLLECTIONS_QUERY, {
    ...contentContext(context),
    type: 'home_featured_collection',
    first: 20,
  })

  return payload.metaobjects?.nodes ?? []
}

export async function fetchShopifyHomeSupportingContentMetaobjects(
  client: StorefrontGraphqlClient,
  context: ShopifyCatalogContext = {},
): Promise<{
  editorials: ShopifyHomeEditorialMetaobject[]
  trustItems: ShopifyHomeTrustItemMetaobject[]
}> {
  const payload = await client.query<ShopifyHomeSupportingContentPayload>(HOME_SUPPORTING_CONTENT_QUERY, {
    ...contentContext(context),
    editorialType: 'home_editorial',
    editorialFirst: 5,
    trustItemType: 'home_trust_item',
    trustItemFirst: 20,
  })

  return {
    editorials: payload.editorials?.nodes ?? [],
    trustItems: payload.trustItems?.nodes ?? [],
  }
}

export async function fetchShopifySiteChrome(client: StorefrontGraphqlClient, context: ShopifyCatalogContext = {}): Promise<{
  primaryDomainHost: string
  announcements: ShopifyAnnouncementMetaobject[]
  headerMenu: ShopifyMenu | null
  footerMenu: ShopifyMenu | null
}> {
  const payload = await client.query<ShopifySiteChromePayload>(SITE_CHROME_QUERY, {
    ...contentContext(context),
    announcementType: 'announcement_bar',
    announcementFirst: 20,
    headerMenuHandle: 'main-menu',
    footerMenuHandle: 'footer',
  })

  return {
    primaryDomainHost: String(payload.shop?.primaryDomain?.host ?? ''),
    announcements: payload.announcements?.nodes ?? [],
    headerMenu: payload.headerMenu ?? null,
    footerMenu: payload.footerMenu ?? null,
  }
}
