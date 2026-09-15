import { describe, expect, it } from 'vitest'
import { applyHistoryChange, parseHistoryChange } from '~~/utils/browsing-history'
import { mapBrowsingHistory } from '~~/services/adapters/browsing-history.adapter'
import { readBrowsingHistory, updateBrowsingHistory } from '~~/services/shopify/browsing-history'

const p = (n: number) => `gid://shopify/Product/${n}`
const customer = 'gid://shopify/Customer/1'
const entry = (n: number, time = n) => ({ productId: p(n), visitedAt: time })
interface HistoryWriteField { ownerId: string; value: string; compareDigest: string | null; key: string; namespace?: string }

describe('member browsing history', () => {
  it('keeps the latest 50 distinct products and moves a revisited product to the front', () => {
    const full = Array.from({ length: 50 }, (_, i) => entry(50 - i))
    const visited = applyHistoryChange(full, { action: 'visit', productId: p(1) }, 100)
    expect(visited[0]).toEqual(entry(1, 100))
    expect(visited).toHaveLength(50)
    expect(visited[49]).toEqual(entry(2))
    const next = applyHistoryChange(full, { action: 'visit', productId: p(51) }, 101)
    expect(next[0]).toEqual(entry(51, 101))
    expect(next).toHaveLength(50)
    expect(next.some(item => item.productId === p(1))).toBe(false)
  })
  it('removes one or all records and does not mutate the original', () => {
    const original = [entry(2), entry(1)]
    expect(applyHistoryChange(original, { action: 'remove', productId: p(2) }, 10)).toEqual([entry(1)])
    expect(applyHistoryChange(original, { action: 'clear' }, 10)).toEqual([])
    expect(original).toEqual([entry(2), entry(1)])
  })
  it('does not move a later concurrent visit backwards', () => {
    expect(applyHistoryChange([entry(2, 200), entry(1, 100)], { action: 'visit', productId: p(1) }, 50)).toEqual([entry(2, 200), entry(1, 100)])
  })
  it('rejects injected identities, timestamps, malformed IDs and ambiguous operations', () => {
    expect(parseHistoryChange({ action: 'clear' })).toEqual({ action: 'clear' })
    expect(parseHistoryChange({ action: 'visit', productId: p(1) })).toEqual({ action: 'visit', productId: p(1) })
    for (const value of [null, [], { action: 'clear', productId: p(1) }, { action: 'visit', productId: '1' }, { action: 'visit', productId: p(1), customerId: customer }, { action: 'visit', productId: p(1), visitedAt: 1 }, { action: 'toggle' }]) {
      expect(() => parseHistoryChange(value)).toThrow()
    }
  })
  it('maps absent history but fails closed on corrupt persisted data or missing digest', () => {
    expect(mapBrowsingHistory(null)).toEqual({ entries: [], digest: null })
    expect(mapBrowsingHistory({ type: 'json', compareDigest: 'd', jsonValue: [entry(1), entry(2)] }).entries).toEqual([entry(2), entry(1)])
    for (const field of [{ type: 'json', compareDigest: 'd', jsonValue: 'broken' }, { type: 'json', jsonValue: [] }, { type: 'json', compareDigest: 'd', jsonValue: [{ productId: p(1), visitedAt: -1 }] }]) {
      expect(() => mapBrowsingHistory(field)).toThrow()
    }
  })
  it('rebases a write after a compare-digest conflict without losing another device visit', async () => {
    let entries = [entry(1)]
    let digest = 'old'
    let writes = 0
    const client = { async request<T>(_query: string, variables: Record<string, unknown> = {}): Promise<T> {
      if (!Array.isArray(variables.metafields)) return { customer: { id: customer, history: { type: 'json', jsonValue: entries, compareDigest: digest } } } as T
      const field = variables.metafields[0] as HistoryWriteField
      if (++writes === 1) {
        entries = [entry(2, 20), ...entries]; digest = 'new'
        return { metafieldsSet: { userErrors: [{ code: 'INVALID_COMPARE_DIGEST' }] } } as T
      }
      expect(field.ownerId).toBe(customer)
      expect(field.compareDigest).toBe('new')
      expect(field.key).toBe('browsing_history')
      expect(field.namespace).toBeUndefined()
      entries = JSON.parse(field.value)
      return { metafieldsSet: { metafields: [{ type: 'json', jsonValue: entries, compareDigest: 'next' }], userErrors: [] } } as T
    } }
    expect(await updateBrowsingHistory(customer, { action: 'visit', productId: p(3) }, client, 30)).toEqual([entry(3, 30), entry(2, 20), entry(1)])
  })
  it('never overwrites a missing customer and bounds persistent conflicts', async () => {
    const missing = { async request<T>(): Promise<T> { return { customer: null } as T } }
    await expect(readBrowsingHistory(customer, missing)).rejects.toThrow()
    let writes = 0
    const conflict = { async request<T>(_query: string, variables: Record<string, unknown> = {}): Promise<T> {
      if (!Array.isArray(variables.metafields)) return { customer: { id: customer, history: null } } as T
      writes++
      expect((variables.metafields[0] as HistoryWriteField).compareDigest).toBeNull()
      return { metafieldsSet: { userErrors: [{ code: 'STALE_OBJECT' }] } } as T
    } }
    await expect(updateBrowsingHistory(customer, { action: 'visit', productId: p(1) }, conflict, 1)).rejects.toThrow()
    expect(writes).toBe(3)
  })
})
