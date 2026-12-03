/** A storefront analytics event before it reaches any sink. */
export interface AnalyticsEvent {
  name: string
  payload: Record<string, unknown>
}

/** A destination for analytics events (backend log, GA4, debug bus, …). */
export interface AnalyticsSink {
  send(event: AnalyticsEvent): void | Promise<void>
}

/** Canonical storefront event names. Extend as new events are wired. */
export const AnalyticsEvents = {
  VIEW_PRODUCT: 'view_item',
  VIEW_ARTICLE: 'view_article',
  SELECT_ARTICLE_PRODUCT: 'select_article_product',
  SELECT_RELATED_ARTICLE: 'select_related_article',
} as const

export interface AnalyticsItem {
  productId: string
  variantId?: string
  name: string
  price: number
  quantity: number
  variant?: string
  listId?: string
  listName?: string
  index?: number
}

export interface AnalyticsContext {
  listViewId?: number
  pageLocation: string
  pageReferrer: string
  pageTitle: string
  locale: string
  country: string
  navigationId: number
}

/** Draft of explicit visitor choices, with unselected categories enabled by default. */
export interface TrackingPreferences {
  analytics: boolean
  marketing: boolean
  preferences: boolean
}

export interface PrivacyPermissions {
  ready: boolean
  analytics: boolean
  marketing: boolean
  saleOfData: boolean
}

export type GoogleConsent = Record<'analytics_storage' | 'ad_storage' | 'ad_user_data' | 'ad_personalization', 'granted' | 'denied'>
export interface Ga4Event { name: string; params: Record<string, unknown> }
export interface EcommercePayload { currency: string; items: AnalyticsItem[]; cartSurface?: 'page' | 'drawer' }
export interface NewsletterEventPayload { trigger?: 'delay' | 'exit_intent' | 'manual' | null; offerCode?: string; offerLabel?: string }
export interface ArticleEventPayload {
  articleSlug: string
  articleId?: string
  category?: 'buying-guides' | 'care' | 'stories'
}
export interface AnalyticsEventMap {
  view_article: ArticleEventPayload
  select_article_product: ArticleEventPayload & { productId: string }
  select_related_article: ArticleEventPayload & { relatedArticleSlug: string }
  page_view: Record<string, never>
  view_item: EcommercePayload
  view_item_list: EcommercePayload
  select_item: EcommercePayload
  add_to_cart: EcommercePayload
  remove_from_cart: EcommercePayload
  view_cart: EcommercePayload
  begin_checkout: EcommercePayload
  search: { searchTerm: string; resultsCount?: number }
  newsletter_popup_view: NewsletterEventPayload
  newsletter_popup_close: NewsletterEventPayload
  newsletter_popup_submit: NewsletterEventPayload
  newsletter_popup_success: NewsletterEventPayload
  newsletter_popup_error: NewsletterEventPayload
  newsletter_coupon_copy: NewsletterEventPayload
}
export type AnalyticsEventName = keyof AnalyticsEventMap
export type TrackResult = 'sent' | 'queued' | 'dropped'
