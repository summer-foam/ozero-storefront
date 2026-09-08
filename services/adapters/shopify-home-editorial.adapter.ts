import type { ShopifyHomeEditorialMetaobject } from '~~/services/shopify/content'
import type { HomeEditorial } from '~~/types/cms-section'

function fieldValue(field?: { value?: string | null } | null): string {
  return String(field?.value ?? '').trim()
}

function imageDetails(entry: ShopifyHomeEditorialMetaobject) {
  return entry.image?.reference?.image
}

export function mapShopifyHomeEditorial(
  entries: ShopifyHomeEditorialMetaobject[],
): HomeEditorial | null {
  for (const entry of entries) {
    const title = fieldValue(entry.heading)
    const body = fieldValue(entry.body)
    const imageSrc = String(imageDetails(entry)?.url ?? '').trim()
    const ctaLabel = fieldValue(entry.buttonLabel)
    const ctaUrl = fieldValue(entry.buttonUrl)

    if (!title || !body || !imageSrc || !ctaLabel || !ctaUrl) continue

    return {
      eyebrow: fieldValue(entry.eyebrow),
      title,
      body,
      imageSrc,
      imageAlt: fieldValue(entry.imageAlt) || String(imageDetails(entry)?.altText ?? '').trim() || title,
      cta: {
        label: ctaLabel,
        to: ctaUrl,
        ariaLabel: ctaLabel,
      },
    }
  }

  return null
}
