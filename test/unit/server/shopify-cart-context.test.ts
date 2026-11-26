import { describe, expect, it, vi } from 'vitest'
import { buildShopifyCartMutation, parseShopifyCartRequest } from '../../../server/utils/shopify/cart'
import { fetchShopifyCart } from '../../../services/shopify/cart'

const cartId = 'gid://shopify/Cart/context?key=secret'
describe('cart market context', () => {
  it.each([{ country: 'CA' }, { language: 'zh' }, { country: '' }, { country: null }, { language: [] }])('rejects explicit invalid context %j', context => {
    expect(() => parseShopifyCartRequest({ operation: 'get', cartId, ...context })).toThrow()
  })
  it('allows decoupled USD country and language pairs', () => {
    expect(parseShopifyCartRequest({ operation: 'get', cartId, country: 'JP', language: 'EN' })).toMatchObject({ country: 'JP', language: 'EN' })
    expect(parseShopifyCartRequest({ operation: 'get', cartId, country: 'CA', language: 'JA' }, { allowedCountries: ['US', 'CA'] })).toMatchObject({ country: 'CA', language: 'JA' })
  })
  it.each([['US', 'EN'], ['KR', 'KO'], ['JP', 'JA']])('uses %s buyer identity and %s query language', (country, language) => {
    const built = buildShopifyCartMutation(parseShopifyCartRequest({ operation: 'create', variantId: 'gid://shopify/ProductVariant/1', quantity: 1, country, language }))
    expect(built.variables).toMatchObject({ language, input: { buyerIdentity: { countryCode: country } } })
    expect(built.query).toContain('@inContext(language: $language)')
    expect(built.query).toContain('buyerIdentity { countryCode }')
    expect(built.query).toContain('warnings { code message target }')
    expect(built.query).not.toContain('@inContext(country:')
  })
  it('infers legacy buyerIdentity country but rejects a conflicting explicit context', () => {
    expect(parseShopifyCartRequest({ operation: 'buyerIdentity', cartId, buyerIdentity: { countryCode: 'KR' } })).toMatchObject({ country: 'KR', language: 'KO' })
    expect(() => parseShopifyCartRequest({ operation: 'buyerIdentity', cartId, country: 'US', language: 'EN', buyerIdentity: { countryCode: 'KR' } })).toThrow()
  })
  it('preserves Shopify adjustments and structured user errors', async () => {
    const warnings = [{ code: 'MERCHANDISE_OUT_OF_STOCK', message: '품절', target: 'line' }]
    const query = vi.fn().mockResolvedValue({ cartLinesAdd: { cart: { id: cartId, buyerIdentity: { countryCode: 'KR' }, lines: { nodes: [] } }, warnings } })
    const request = { operation: 'add' as const, cartId, variantId: 'gid://shopify/ProductVariant/1', quantity: 1, country: 'KR', language: 'KO' }
    expect((await fetchShopifyCart(request, { query })).cart).toMatchObject({ buyerCountryCode: 'KR', warnings })
    const userErrors = [{ field: ['lines', '0'], code: 'INVALID', message: 'Invalid line' }]
    query.mockResolvedValue({ cartLinesAdd: { userErrors, warnings } })
    await expect(fetchShopifyCart(request, { query })).rejects.toMatchObject({ userErrors, warnings })
  })
})
