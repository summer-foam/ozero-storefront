import { AnalyticsEventName, AnalyticsPageType, ShopifySalesChannel } from '@shopify/hydrogen-react/analytics-constants'
import type {
  ClientBrowserParameters,
  ShopifyAnalytics,
  ShopifyAnalyticsProduct,
} from '@shopify/hydrogen-react/analytics-types'
import type { CurrencyCode, LanguageCode } from '@shopify/hydrogen-react/storefront-api-types'
import type { AnalyticsContext, Ga4Event, PrivacyPermissions } from '~~/types/analytics'

const SHOP_GID_PATTERN = /^gid:\/\/shopify\/Shop\/\d+$/
const CART_GID_PATTERN = /^gid:\/\/shopify\/Cart\/[^?\s]+(?:\?key=[^\s]+)?$/
const NUMERIC_ID_PATTERN = /^\d+$/

export interface ShopifyAnalyticsAdapterInput {
  shopId: string
  storefrontId?: string
  currency: string
  cartId?: string | null
  context: AnalyticsContext
  permissions: PrivacyPermissions
  browser: ClientBrowserParameters
}

function stripLocalePrefix(pathname: string): string {
  const normalized = pathname.trim() || '/'
  const stripped = normalized.replace(/^\/(?:ja|ko)(?=\/|$)/i, '')
  return stripped || '/'
}

export function inferShopifyPageType(pathname: string): string {
  const bare = stripLocalePrefix(pathname).replace(/\/+$/, '') || '/'
  if (bare === '/') return AnalyticsPageType.home
  if (bare.startsWith('/product/')) return AnalyticsPageType.product
  if (bare === '/collections') return AnalyticsPageType.listCollections
  if (bare.startsWith('/collections/')) return AnalyticsPageType.collection
  if (bare === '/search' || bare.startsWith('/search/')) return AnalyticsPageType.search
  if (bare === '/cart') return AnalyticsPageType.cart
  if (bare === '/blog') return AnalyticsPageType.blog
  if (bare.startsWith('/blog/')) return AnalyticsPageType.article
  if (bare.startsWith('/policies/')) return AnalyticsPageType.policy
  if (bare === '/login') return AnalyticsPageType.customersLogin
  if (bare === '/register') return AnalyticsPageType.customersRegister
  if (bare === '/forgot-password') return AnalyticsPageType.customersResetPassword
  if (bare.startsWith('/account/orders')) return AnalyticsPageType.customersOrder
  if (bare.startsWith('/account/address-book')) return AnalyticsPageType.customersAddresses
  if (bare.startsWith('/account')) return AnalyticsPageType.customersAccount
  return AnalyticsPageType.page
}

export function normalizeShopifyShopId(value: string): string {
  const trimmed = value.trim()
  if (SHOP_GID_PATTERN.test(trimmed)) return trimmed
  if (NUMERIC_ID_PATTERN.test(trimmed)) return `gid://shopify/Shop/${trimmed}`
  return ''
}

function toAcceptedLanguage(locale: string): LanguageCode {
  const normalized = locale.trim().replace('_', '-').toUpperCase()
  const base = normalized.split('-')[0] || 'EN'
  return base as LanguageCode
}

function toProductGid(itemId: unknown): string {
  const raw = String(itemId ?? '').trim()
  if (/^gid:\/\/shopify\/Product\/\d+$/.test(raw)) return raw
  if (NUMERIC_ID_PATTERN.test(raw)) return `gid://shopify/Product/${raw}`
  return ''
}

function toVariantGid(variantId: unknown): string | undefined {
  const raw = String(variantId ?? '').trim()
  if (/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(raw)) return raw
  if (NUMERIC_ID_PATTERN.test(raw)) return `gid://shopify/ProductVariant/${raw}`
  return undefined
}

function mapProducts(rawItems: unknown): ShopifyAnalyticsProduct[] {
  if (!Array.isArray(rawItems)) return []
  const products: ShopifyAnalyticsProduct[] = []
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Record<string, unknown>
    const productGid = toProductGid(item.item_id ?? item.productId)
    const name = String(item.item_name ?? item.name ?? '').trim()
    const priceNum = Number(item.price)
    if (!productGid || !name || !Number.isFinite(priceNum) || priceNum < 0) continue
    const variantGid = toVariantGid(item.item_variant ?? item.variantId)
    const quantity = Number.isSafeInteger(item.quantity) && Number(item.quantity) > 0 ? Number(item.quantity) : 1
    products.push({
      productGid,
      ...(variantGid ? { variantGid } : {}),
      name,
      brand: String(item.item_brand ?? 'OZERO'),
      price: priceNum.toFixed(2),
      quantity,
    })
  }
  return products
}

function extractCollectionHandle(pathname: string, listId: unknown): string {
  const bare = stripLocalePrefix(pathname)
  const match = /^\/collections\/([^/?#]+)/.exec(bare)
  if (match?.[1]) return decodeURIComponent(match[1])
  const id = String(listId ?? '').trim()
  if (id.startsWith('collection:')) return id.slice('collection:'.length)
  return ''
}

export function toShopifyAnalyticsEvents(
  event: Ga4Event,
  input: ShopifyAnalyticsAdapterInput,
): ShopifyAnalytics[] {
  if (!input.permissions.ready || !input.permissions.analytics) return []
  const shopId = normalizeShopifyShopId(input.shopId)
  if (!shopId) return []

  const pageLocation = String(event.params.page_location ?? input.context.pageLocation ?? '').trim()
  if (!pageLocation || pageLocation.endsWith('/private')) return []

  let pathname: string
  let search: string
  try {
    const parsedUrl = new URL(pageLocation)
    pathname = parsedUrl.pathname
    search = parsedUrl.search
  }
  catch {
    return []
  }

  const currency = String(event.params.currency ?? input.currency ?? 'USD').trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(currency)) return []

  const storefrontId = (input.storefrontId || '0').trim() || '0'
  const basePayload = {
    ...input.browser,
    url: pageLocation,
    path: pathname,
    search,
    title: String(event.params.page_title ?? input.context.pageTitle ?? input.browser.title ?? ''),
    referrer: String(event.params.page_referrer ?? input.context.pageReferrer ?? input.browser.referrer ?? ''),
    canonicalUrl: pageLocation,
    hasUserConsent: true,
    analyticsAllowed: input.permissions.analytics,
    marketingAllowed: input.permissions.marketing,
    saleOfDataAllowed: input.permissions.saleOfData,
    shopId,
    storefrontId,
    shopifySalesChannel: ShopifySalesChannel.headless,
    currency: currency as CurrencyCode,
    acceptedLanguage: toAcceptedLanguage(String(event.params.locale ?? input.context.locale ?? 'en')),
  }

  if (event.name === 'page_view') {
    return [{
      eventName: AnalyticsEventName.PAGE_VIEW,
      payload: {
        ...basePayload,
        pageType: inferShopifyPageType(pathname),
      },
    }]
  }

  if (event.name === 'view_item') {
    const products = mapProducts(event.params.items)
    if (!products.length) return []
    const totalValue = Number(event.params.value)
    return [{
      eventName: AnalyticsEventName.PRODUCT_VIEW,
      payload: {
        ...basePayload,
        pageType: AnalyticsPageType.product,
        resourceId: products[0]!.productGid,
        products,
        ...(Number.isFinite(totalValue) ? { totalValue } : {}),
      },
    }]
  }

  if (event.name === 'view_item_list') {
    const collectionHandle = extractCollectionHandle(pathname, event.params.item_list_id)
    if (!collectionHandle) return []
    const products = mapProducts(event.params.items)
    return [{
      eventName: AnalyticsEventName.COLLECTION_VIEW,
      payload: {
        ...basePayload,
        pageType: AnalyticsPageType.collection,
        collectionHandle,
        ...(products.length ? { products } : {}),
      },
    }]
  }

  if (event.name === 'search') {
    const searchString = String(event.params.search_term ?? '').trim()
    if (!searchString) return []
    return [{
      eventName: AnalyticsEventName.SEARCH_VIEW,
      payload: {
        ...basePayload,
        pageType: AnalyticsPageType.search,
        searchString,
      },
    }]
  }

  if (event.name === 'add_to_cart') {
    const cartId = String(input.cartId ?? '').trim()
    if (!CART_GID_PATTERN.test(cartId)) return []
    const products = mapProducts(event.params.items)
    if (!products.length) return []
    const totalValue = Number(event.params.value)
    return [{
      eventName: AnalyticsEventName.ADD_TO_CART,
      payload: {
        ...basePayload,
        cartId,
        products,
        ...(Number.isFinite(totalValue) ? { totalValue } : {}),
      },
    }]
  }

  return []
}
