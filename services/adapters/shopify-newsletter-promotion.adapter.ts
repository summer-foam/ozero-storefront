import { newsletterOffer as fallbackOffer } from '~~/config/newsletter-offer'
import type { ShopifyMetaobjectImageField, ShopifyMetaobjectTextField } from '~~/services/shopify/content'
import type { NewsletterPromotionConfig } from '~~/types/newsletter'

export interface ShopifyNewsletterPromotionMetaobject {
  handle?: string | null
  enabled?: ShopifyMetaobjectTextField | null
  code?: ShopifyMetaobjectTextField | null
  label?: ShopifyMetaobjectTextField | null
  terms?: ShopifyMetaobjectTextField | null
  eyebrow?: ShopifyMetaobjectTextField | null
  subtitle?: ShopifyMetaobjectTextField | null
  heading?: ShopifyMetaobjectTextField | null
  image?: ShopifyMetaobjectImageField | null
}

function textValue(field?: ShopifyMetaobjectTextField | null): string {
  return String(field?.value ?? '').trim()
}

export function disabledNewsletterPromotion(): NewsletterPromotionConfig {
  return {
    enabled: false,
    offer: { ...fallbackOffer },
  }
}

export function mapShopifyNewsletterPromotion(
  nodes: ShopifyNewsletterPromotionMetaobject[] | null | undefined,
): NewsletterPromotionConfig {
  const candidates = (nodes ?? []).filter((node): node is ShopifyNewsletterPromotionMetaobject => Boolean(node))
  if (!candidates.length) return disabledNewsletterPromotion()

  const active = candidates.find(node => textValue(node.enabled).toLowerCase() === 'true')
  if (!active) return disabledNewsletterPromotion()

  const code = textValue(active.code)
  const label = textValue(active.label)
  if (!code || !label) return disabledNewsletterPromotion()

  const terms = textValue(active.terms)
  const eyebrow = textValue(active.eyebrow) || undefined
  const subtitle = textValue(active.subtitle) || undefined
  const heading = textValue(active.heading) || undefined
  const imageUrl = String(active.image?.reference?.image?.url ?? '').trim() || undefined

  return {
    enabled: true,
    offer: {
      code,
      label,
      terms,
      autoExchange: false,
    },
    ...(eyebrow ? { eyebrow } : {}),
    ...(subtitle ? { subtitle } : {}),
    ...(heading ? { heading } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  }
}
