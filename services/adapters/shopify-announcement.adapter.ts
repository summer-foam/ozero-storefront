import type { ShopifyAnnouncementMetaobject } from '~~/services/shopify/content'
import type { Announcement } from '~~/types/announcement'

function fieldValue(field?: { value?: string | null } | null): string {
  return String(field?.value ?? '').trim()
}

function sortOrder(entry: ShopifyAnnouncementMetaobject): number {
  const value = Number(fieldValue(entry.sortOrder))
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY
}

function isEnabled(entry: ShopifyAnnouncementMetaobject): boolean {
  return fieldValue(entry.enabled).toLowerCase() !== 'false'
}

export function mapShopifyAnnouncements(entries: ShopifyAnnouncementMetaobject[]): Announcement[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => isEnabled(entry) && Boolean(fieldValue(entry.message)))
    .sort((left, right) => sortOrder(left.entry) - sortOrder(right.entry) || left.index - right.index)
    .map(({ entry, index }) => {
      const link = fieldValue(entry.linkUrl)
      return {
        id: String(entry.handle ?? '').trim() || `announcement-${index + 1}`,
        text: fieldValue(entry.message),
        subText: fieldValue(entry.subText),
        textColor: fieldValue(entry.textColor),
        cta: link
          ? { to: link, external: /^https?:\/\//i.test(link) }
          : null,
      }
    })
}
