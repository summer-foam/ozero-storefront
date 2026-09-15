import type { BrowsingHistoryEntry } from '~~/types/browsing-history'
import { HISTORY_LIMIT, isHistoryProductId } from '~~/utils/browsing-history'

export interface HistoryMetafield { type?: string; jsonValue?: unknown; compareDigest?: string | null }

export function mapBrowsingHistory(field: HistoryMetafield | null): { entries: BrowsingHistoryEntry[]; digest: string | null } {
  if (field === null) return { entries: [], digest: null }
  if (!field || field.type !== 'json' || typeof field.compareDigest !== 'string' || !field.compareDigest
    || !Array.isArray(field.jsonValue) || field.jsonValue.length > HISTORY_LIMIT) throw new Error('Invalid saved history')
  const entries: BrowsingHistoryEntry[] = []
  for (const value of field.jsonValue) {
    if (!value || !isHistoryProductId(value.productId) || !Number.isSafeInteger(value.visitedAt) || value.visitedAt <= 0
      || entries.some(entry => entry.productId === value.productId)) throw new Error('Invalid saved history')
    entries.push({ productId: value.productId, visitedAt: value.visitedAt })
  }
  return { entries: entries.sort((a, b) => b.visitedAt - a.visitedAt), digest: field.compareDigest }
}
