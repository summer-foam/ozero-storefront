import type { ConsentCategory } from '~~/types/consent'

/** A storefront analytics event before it reaches any sink. */
export interface AnalyticsEvent {
  name: string
  payload: Record<string, unknown>
}

/** A destination for analytics events (backend log, GA4, debug bus, …). */
export interface AnalyticsSink {
  requiredConsent?: ConsentCategory[]
  send(event: AnalyticsEvent): void
}

/** Body of POST /accessLog/SaveAccessLog (fire-and-forget visitor log). */
export interface AccessLogDto {
  contents: string
  behavior: number
  behaviorType: number
  targetId: number
}

/** Canonical storefront event names. Extend as new events are wired. */
export const AnalyticsEvents = {
  VIEW_PRODUCT: 'view_product',
} as const

/** Backend `behaviorType` enum: browse vs operation. */
export const BehaviorType = {
  Browse: 0,
  Operation: 1,
} as const
