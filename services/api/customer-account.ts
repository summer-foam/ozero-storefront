export interface AccountRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: object
  query?: Record<string, string | number | undefined>
}

export function createCustomerAccountApi(fetcher: typeof $fetch, sessionKey: () => string | null) {
  return {
    request<T>(path: string, options: AccountRequestOptions = {}): Promise<T> {
      if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Invalid account path')
      const key = sessionKey()
      return fetcher<T>(`/api/shopify/account${path}`, {
        method: options.method || 'GET',
        query: options.query,
        headers: { ...(key ? { 'X-Ozero-Session': key } : {}), ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
        ...(options.body ? { body: JSON.stringify(options.body) } : {}),
        retry: 0,
      }) as Promise<T>
    },
  }
}
export type CustomerAccountApi = ReturnType<typeof createCustomerAccountApi>
