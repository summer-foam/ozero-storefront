import { describe, expect, it, vi } from 'vitest'
import { parseCustomerVariantOptionsInput, resolveCustomerVariantOptions } from '~~/services/shopify/customer-variant-options'
import { mapCustomerVariantOptions } from '~~/services/adapters/customer-variant-options.adapter'
const productId = 'gid://shopify/Product/1'
describe('current exchange variant options', () => {
  it('binds locale to an enabled market and rejects excessive or non-product IDs', () => {
    expect(parseCustomerVariantOptionsInput({ productIds: [productId, productId], locale: 'ja' })).toEqual({ productIds: [productId], country: 'JP', language: 'JA' })
    expect(parseCustomerVariantOptionsInput({ productIds: [productId], locale: 'ko' })).toEqual({ productIds: [productId], country: 'KR', language: 'KO' })
    for (const value of [{ productIds: [productId], locale: 'fr' }, { productIds: ['gid://shopify/Customer/1'], locale: 'en' }, { productIds: Array(51).fill(productId), locale: 'en' }, { productIds: [productId], locale: 'en', country: 'JP' }]) expect(() => parseCustomerVariantOptionsInput(value)).toThrow()
  })
  it('returns only stable variant fields and human-readable replacement labels', () => {
    expect(mapCustomerVariantOptions('Gloves', [{ id: 'gid://shopify/ProductVariant/1', title: 'Default Title', availableForSale: true }, { id: 'gid://shopify/ProductVariant/2', title: 'Medium / Black', availableForSale: false }])).toEqual([{ id: 'gid://shopify/ProductVariant/1', title: 'Gloves', available: true }, { id: 'gid://shopify/ProductVariant/2', title: 'Medium / Black', available: false }])
  })
  it('reads later variant pages with the current market and keeps removed products empty', async () => {
    const removed = 'gid://shopify/Product/2'
    const client = { query: vi.fn().mockResolvedValueOnce({ node: { id: productId, title: 'Gloves', variants: { nodes: [{ id: 'gid://shopify/ProductVariant/1', title: 'Small', availableForSale: false }], pageInfo: { hasNextPage: true, endCursor: 'next' } } } }).mockResolvedValueOnce({ node: null }).mockResolvedValueOnce({ node: { id: productId, title: 'Gloves', variants: { nodes: [{ id: 'gid://shopify/ProductVariant/2', title: 'Medium', availableForSale: true }], pageInfo: { hasNextPage: false } } } }) }
    const result = await resolveCustomerVariantOptions({ productIds: [productId, removed], locale: 'ja' }, client)
    expect(result).toEqual({ [productId]: [{ id: 'gid://shopify/ProductVariant/1', title: 'Small', available: false }, { id: 'gid://shopify/ProductVariant/2', title: 'Medium', available: true }], [removed]: [] })
    expect(client.query.mock.calls.every(call => call[1].country === 'JP' && call[1].language === 'JA')).toBe(true)
  })
  it('does not turn truncated or mismatched products into a successful option list', async () => {
    const client = { query: vi.fn().mockResolvedValue({ node: { id: productId, title: 'Gloves', variants: { nodes: [], pageInfo: { hasNextPage: true, endCursor: null } } } }) }
    await expect(resolveCustomerVariantOptions({ productIds: [productId], locale: 'en' }, client)).rejects.toThrow()
  })
})
