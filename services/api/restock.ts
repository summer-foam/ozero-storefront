import type { AuthUser } from '~~/types/auth'
import type { RestockListResult, RestockSubscribeInput, RestockSubscription } from '~~/types/restock'

export interface RestockConfigResult { enabled: boolean }
export interface RestockSessionResult { user: AuthUser | null; sessionKey: string | null }

export function getRestockConfig(fetcher: typeof $fetch = $fetch) {
  return fetcher<RestockConfigResult>('/api/shopify/restock/config', { retry: 0 })
}

export function getRestockSession(fetcher: typeof $fetch = $fetch) {
  return fetcher<RestockSessionResult>('/api/shopify/auth/session', { retry: 0 })
}

export function getRestockSubscriptions(sessionKey: string, fetcher: typeof $fetch = $fetch) {
  return fetcher<RestockListResult>('/api/shopify/restock', {
    headers: { 'X-Ozero-Session': sessionKey },
    retry: 0,
  })
}

export function subscribeToRestock(input: RestockSubscribeInput, sessionKey: string, fetcher: typeof $fetch = $fetch) {
  return fetcher<{ subscription: RestockSubscription }>('/api/shopify/restock', {
    method: 'POST',
    headers: { 'X-Ozero-Session': sessionKey },
    body: input,
    retry: 0,
  })
}

export function cancelRestockSubscription(id: string, sessionKey: string, fetcher: typeof $fetch = $fetch) {
  return fetcher<{ ok: true }>('/api/shopify/restock/cancel', {
    method: 'POST',
    headers: { 'X-Ozero-Session': sessionKey },
    body: { id },
    retry: 0,
  })
}
