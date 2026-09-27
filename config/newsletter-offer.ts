import type { NewsletterOffer } from '~~/types/newsletter'

// Keep the promotion dormant until the Shopify discount and welcome email are restored.
export const NEWSLETTER_PROMOTION_ENABLED = false

export const newsletterOffer: NewsletterOffer = {
  code: 'WELCOME15',
  label: '15% off',
  terms: '15% off your first order. One use per customer. Cannot be combined with other discounts.',
  autoExchange: false,
}
