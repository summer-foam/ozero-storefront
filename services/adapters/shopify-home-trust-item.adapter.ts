import type { ShopifyHomeTrustItemMetaobject } from '~~/services/shopify/content'
import type { HomeTrustItem } from '~~/types/cms-section'

const DEFAULT_ICON = 'i-lucide-circle-check'
const LUCIDE_ICON_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function fieldValue(field?: { value?: string | null } | null): string {
  return String(field?.value ?? '').trim()
}

function sortOrder(entry: ShopifyHomeTrustItemMetaobject): number {
  const rawValue = fieldValue(entry.sortOrder)
  if (!rawValue) return Number.POSITIVE_INFINITY
  const value = Number(rawValue)
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY
}

function iconName(entry: ShopifyHomeTrustItemMetaobject): string {
  const configured = fieldValue(entry.icon).toLowerCase()
  const bareName = configured.startsWith('i-lucide-') ? configured.slice('i-lucide-'.length) : configured
  return LUCIDE_ICON_PATTERN.test(bareName) ? `i-lucide-${bareName}` : DEFAULT_ICON
}

function isEnabled(entry: ShopifyHomeTrustItemMetaobject): boolean {
  return fieldValue(entry.enabled).toLowerCase() !== 'false'
}

export function mapShopifyHomeTrustItems(
  entries: ShopifyHomeTrustItemMetaobject[],
): HomeTrustItem[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => isEnabled(entry) && Boolean(fieldValue(entry.label)))
    .sort((left, right) => sortOrder(left.entry) - sortOrder(right.entry) || left.index - right.index)
    .map(({ entry, index }) => {
      const to = fieldValue(entry.linkUrl)
      return {
        id: fieldValue({ value: entry.handle }) || `trust-${index + 1}`,
        text: fieldValue(entry.label),
        icon: iconName(entry),
        ...(to ? { to } : {}),
      }
    })
}
