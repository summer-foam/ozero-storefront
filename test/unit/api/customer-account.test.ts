import { describe, expect, it, vi } from 'vitest'
import { createCustomerAccountApi } from '~~/services/api/customer-account'

describe('account API session binding', () => {
  it('uses the current session for every request and disables automatic mutation retry', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true })
    let key = 'first'
    const api = createCustomerAccountApi(fetcher as unknown as typeof $fetch, () => key)
    await api.request('/profile', { method: 'PATCH', body: { nickname: 'snow' } })
    expect(fetcher).toHaveBeenLastCalledWith('/api/shopify/account/profile', expect.objectContaining({ retry: 0, headers: expect.objectContaining({ 'X-Ozero-Session': 'first' }) }))
    key = 'second'
    await api.request('/orders')
    expect(fetcher).toHaveBeenLastCalledWith('/api/shopify/account/orders', expect.objectContaining({ headers: expect.objectContaining({ 'X-Ozero-Session': 'second' }) }))
  })
  it('does not allow callers to send bound requests to another origin', async () => {
    const fetcher = vi.fn()
    const api = createCustomerAccountApi(fetcher as unknown as typeof $fetch, () => 'private')
    expect(() => api.request('//example.com')).toThrow()
    expect(fetcher).not.toHaveBeenCalled()
  })
})
