import { describe, expect, it } from 'vitest'
import { applyWishlistChange, parseWishlistChange } from '~~/utils/wishlist'
import { readCustomerWishlist, updateCustomerWishlist } from '~~/services/shopify/wishlist'

const p = (id: number) => `gid://shopify/Product/${id}`
describe('Shopify wishlist semantics', () => {
  it('validates IDs and operations without accepting caller-supplied customer identity', () => {
    expect(parseWishlistChange({ action: 'add', productIds: [p(1), p(1)] })).toEqual({ action: 'add', productIds: [p(1)] })
    for (const input of [{ action: 'toggle', productIds: [p(1)] }, { action: 'add', productIds: ['1'] }, { action: 'merge', productIds: [p(1)], customerId: 'victim' }]) {
      expect(() => parseWishlistChange(input)).toThrow()
    }
  })
  it('deduplicates merges and makes retried writes idempotent', () => {
    expect(applyWishlistChange([p(1)], { action: 'merge', productIds: [p(1), p(2)] })).toEqual([p(1), p(2)])
    expect(applyWishlistChange([p(1)], { action: 'add', productIds: [p(1)] })).toEqual([p(1)])
    expect(applyWishlistChange([p(1)], { action: 'remove', productIds: [p(2)] })).toEqual([p(1)])
  })
  it('rejects overflow without discarding existing or guest items', () => {
    const full = Array.from({ length: 128 }, (_, i) => p(i + 1))
    expect(() => applyWishlistChange(full, { action: 'merge', productIds: [p(200)] })).toThrow(/128/)
    expect(applyWishlistChange(full, { action: 'remove', productIds: [p(1)] })).toHaveLength(127)
  })
  it('re-reads after a concurrent write and preserves the other device changes', async () => {
    let ids = [p(1)]
    let digest = 'old'
    let conflicted = false
    const client = { async request<T>(_query: string, variables: Record<string, unknown>): Promise<T> {
      if (!variables.metafields) return { customer: { saved: { jsonValue: ids, compareDigest: digest, type: 'list.product_reference' } } } as T
      const field = variables.metafields[0]
      if (!conflicted) {
        ids = [p(1), p(2)]; digest = 'new'; conflicted = true
        return { metafieldsSet: { userErrors: [{ code: 'INVALID_COMPARE_DIGEST' }] } } as T
      }
      expect(field.ownerId).toBe('gid://shopify/Customer/1')
      expect(field.compareDigest).toBe('new')
      ids = JSON.parse(field.value)
      return { metafieldsSet: { metafields: [{ jsonValue: ids, compareDigest: 'next', type: 'list.product_reference' }], userErrors: [] } } as T
    } }
    expect(await updateCustomerWishlist('gid://shopify/Customer/1', { action: 'add', productIds: [p(3)] }, client)).toEqual([p(1), p(2), p(3)])
  })
  it('fails closed on unreadable stored values instead of overwriting them', async () => {
    const client = { async request<T>(): Promise<T> { return { customer: { saved: { jsonValue: 'broken', compareDigest: 'old', type: 'json' } } } as T } }
    await expect(readCustomerWishlist('gid://shopify/Customer/1', client)).rejects.toThrow()
  })
})
