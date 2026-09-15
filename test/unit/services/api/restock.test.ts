import { describe, expect, it, vi } from 'vitest'
import {
  cancelRestockSubscription,
  getRestockConfig,
  getRestockSubscriptions,
  subscribeToRestock,
} from '../../../../services/api/restock'

describe('restock API client', () => {
  it('keeps config public and binds private reads to the current browser session', async () => {
    const fetcher = vi.fn().mockResolvedValue({ enabled: true })

    await getRestockConfig(fetcher as typeof $fetch)
    await getRestockSubscriptions('session-one', fetcher as typeof $fetch)

    expect(fetcher.mock.calls).toEqual([
      ['/api/shopify/restock/config', { retry: 0 }],
      ['/api/shopify/restock', { headers: { 'X-Ozero-Session': 'session-one' }, retry: 0 }],
    ])
  })

  it('sends only the variant market contract for subscribe and only the owned id for cancel', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true })

    await subscribeToRestock({ variantId: 'gid://shopify/ProductVariant/7', locale: 'ja', country: 'JP' }, 'bound-session', fetcher as typeof $fetch)
    await cancelRestockSubscription('subscription-7', 'bound-session', fetcher as typeof $fetch)

    expect(fetcher.mock.calls).toEqual([
      ['/api/shopify/restock', {
        method: 'POST',
        headers: { 'X-Ozero-Session': 'bound-session' },
        body: { variantId: 'gid://shopify/ProductVariant/7', locale: 'ja', country: 'JP' },
        retry: 0,
      }],
      ['/api/shopify/restock/cancel', {
        method: 'POST',
        headers: { 'X-Ozero-Session': 'bound-session' },
        body: { id: 'subscription-7' },
        retry: 0,
      }],
    ])
  })
})
