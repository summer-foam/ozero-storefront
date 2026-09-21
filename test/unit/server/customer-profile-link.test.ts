import type { $Fetch } from 'ofetch'
import { describe, expect, it, vi } from 'vitest'
import { getHostedCustomerProfileUrl } from '~~/server/utils/shopify/customer-profile-link'

describe('hosted Shopify profile URL', () => {
  it('derives only the official profile from the configured shop discovery and keeps locale', async () => {
    const fetcher = vi.fn().mockResolvedValue({ graphql_api: 'https://shopify.com/76464029831/account/customer/api/2026-07/graphql' })
    expect(await getHostedCustomerProfileUrl('ozero-store.myshopify.com', 'ja', fetcher as $Fetch)).toBe('https://shopify.com/76464029831/account/profile?locale=ja')
    expect(fetcher).toHaveBeenCalledWith('https://ozero-store.myshopify.com/.well-known/customer-account-api', expect.objectContaining({ retry: 0, redirect: 'error' }))
  })
  it.each(['http://shopify.com/1/account/customer/api/2026-07/graphql', 'https://evil.test/1/account/customer/api/2026-07/graphql', 'https://shopify.com.evil.test/1/account/customer/api/2026-07/graphql', 'https://user@shopify.com/1/account/customer/api/2026-07/graphql', 'https://shopify.com:8443/1/account/customer/api/2026-07/graphql', 'https://shopify.com/1/account/customer/api/2026-07/graphql?redirect=https://evil.test', 'https://shopify.com/other'])('rejects malformed discovery %s', async url => {
    await expect(getHostedCustomerProfileUrl('ozero-store.myshopify.com', 'en', vi.fn().mockResolvedValue({ graphql_api: url }) as $Fetch)).rejects.toMatchObject({ statusCode: 503 })
  })
  it('rejects arbitrary store hosts before making a request', async () => {
    const fetcher = vi.fn()
    await expect(getHostedCustomerProfileUrl('evil.test', 'en', fetcher as $Fetch)).rejects.toMatchObject({ statusCode: 503 })
    expect(fetcher).not.toHaveBeenCalled()
  })
})
