import type { BrowsingHistoryChange, BrowsingHistoryEntry } from '~~/types/browsing-history'

export const HISTORY_LIMIT = 50
export const isHistoryProductId = (value: unknown): value is string => typeof value === 'string' && /^gid:\/\/shopify\/Product\/[1-9]\d{0,19}$/.test(value)

export function parseHistoryChange(value: unknown): BrowsingHistoryChange {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid history request')
  const body = value as Record<string, unknown>
  if (body.action === 'clear' && Object.keys(body).length === 1) return { action: 'clear' }
  if ((body.action === 'visit' || body.action === 'remove') && isHistoryProductId(body.productId)
    && Object.keys(body).length === 2) return { action: body.action, productId: body.productId }
  throw new Error('Invalid history request')
}

export function applyHistoryChange(entries: BrowsingHistoryEntry[], change: BrowsingHistoryChange, now: number): BrowsingHistoryEntry[] {
  if (change.action === 'clear') return []
  const next = entries.filter(entry => entry.productId !== change.productId)
  if (change.action === 'visit') {
    const previous = entries.find(entry => entry.productId === change.productId)?.visitedAt ?? 0
    next.unshift({ productId: change.productId, visitedAt: Math.max(now, previous) })
  }
  return next.sort((a, b) => b.visitedAt - a.visitedAt).slice(0, HISTORY_LIMIT)
}
