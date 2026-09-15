/** Public, frontend-stable back-in-stock models. Never expose delivery payloads. */
export type RestockStatus = 'waiting' | 'queued' | 'notified' | 'cancelled' | 'expired' | 'unavailable' | 'failed' | 'uncertain'
export interface RestockSubscription {
  id: string
  variantId: string
  productId: string
  title: string
  variantTitle: string
  image: string
  productUrl: string
  locale: 'en' | 'ja' | 'ko'
  country: string
  status: RestockStatus
  createdAt: number
  expiresAt: number
}
export interface RestockSubscribeInput { variantId: string; locale: 'en' | 'ja' | 'ko'; country: string }
export interface RestockListResult { subscriptions: RestockSubscription[] }
