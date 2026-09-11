import { afterEach, describe, expect, it, vi } from 'vitest'
import { getShopifyCheckout } from '../../../services/api/shopify-cart'

afterEach(() => vi.unstubAllGlobals())
describe('checkout session binding', () => {
  it.each(['account-A', null])('binds checkout to the observed session %s', async (sessionKey) => {
    const fetcher = vi.fn().mockResolvedValue({ sessionKey, user: sessionKey ? { id: 'A' } : null })
    fetcher.mockResolvedValueOnce({ sessionKey, user: sessionKey ? { id: 'A' } : null })
      .mockResolvedValueOnce({ cart: { id: 'cart' }, checkoutUrl: 'https://store.myshopify.com/checkout' })
    vi.stubGlobal('$fetch', fetcher)
    await expect(getShopifyCheckout('cart')).resolves.toHaveProperty('checkoutUrl')
    expect(fetcher).toHaveBeenNthCalledWith(2, '/api/shopify/checkout', {
      method: 'POST', body: { cartId: 'cart' }, retry: 0, headers: { 'X-Ozero-Session': sessionKey ?? 'guest' },
    })
  })
  it('discards a prepared checkout if the account changes before navigation', async () => {
    vi.stubGlobal('$fetch', vi.fn().mockResolvedValueOnce({ sessionKey: 'A' })
      .mockResolvedValueOnce({ cart: { id: 'cart' }, checkoutUrl: 'https://store.myshopify.com/checkout' })
      .mockResolvedValueOnce({ sessionKey: 'B' }))
    await expect(getShopifyCheckout('cart')).rejects.toThrow()
  })
  it('does not prepare checkout when session verification fails', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('offline'))
    vi.stubGlobal('$fetch', fetcher)
    await expect(getShopifyCheckout('cart')).rejects.toThrow()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher.mock.calls[0]![0]).toBe('/api/shopify/auth/session')
  })
})
