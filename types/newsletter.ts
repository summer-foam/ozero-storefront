export type NewsletterPopupTrigger = 'delay' | 'exit_intent' | 'manual'

export interface NewsletterOffer {
  code: string
  label: string
  terms: string
  autoExchange: boolean
}

export interface NewsletterPromotionConfig {
  enabled: boolean
  offer: NewsletterOffer
  eyebrow?: string
  subtitle?: string
  heading?: string
  imageUrl?: string
}

export interface NewsletterSubscribeResult {
  message: string
}

export interface NewsletterAnalyticsPayload extends Record<string, unknown> {
  trigger?: NewsletterPopupTrigger | null
  offerCode: string
  offerLabel: string
}
