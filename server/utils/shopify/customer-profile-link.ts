import { $fetch as ofetch, type $Fetch } from 'ofetch'
import { normalizeShopifyDomain } from '~~/config/shopify-runtime'
import { CustomerAuthError, customerLocale } from './customer-auth'

/** Resolve the hosted profile from this store's public discovery, never from user input. */
export async function getHostedCustomerProfileUrl(storeDomain: string, locale: unknown, fetcher: $Fetch = ofetch): Promise<string> {
  try {
    const domain = normalizeShopifyDomain(storeDomain)
    if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(domain)) throw new Error('Invalid store')
    const discovery = await fetcher<{ graphql_api: string }>(`https://${domain}/.well-known/customer-account-api`, { timeout: 10_000, retry: 0, redirect: 'error' })
    const api = new URL(discovery.graphql_api)
    const match = api.pathname.match(/^\/(\d+)\/account\/customer\/api\/[^/]+\/graphql$/)
    if (api.origin !== 'https://shopify.com' || api.username || api.password || api.search || api.hash || !match) throw new Error('Invalid account discovery')
    const profile = new URL(`https://shopify.com/${match[1]}/account/profile`)
    profile.searchParams.set('locale', customerLocale(locale))
    return profile.toString()
  } catch { throw new CustomerAuthError(503, 'Your account settings are temporarily unavailable. Please retry.') }
}
