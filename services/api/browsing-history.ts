import { contextQuery } from './shopify'
import type { BrowsingHistoryChange, BrowsingHistoryPage } from '~~/types/browsing-history'
import type { CustomerSessionView } from '~~/types/wishlist'
import { createCustomerAccountApi, type CustomerAccountApi } from './customer-account'

export const historySession = () => $fetch<CustomerSessionView>('/api/shopify/auth/session', { retry: 0 })
export const recordHistoryVisit = (productId: string, key: string) =>
  createCustomerAccountApi($fetch, () => key).request('/history', { method: 'POST', body: { action: 'visit', productId } })
export const loadBrowsingHistory = (api: CustomerAccountApi, country: string, language: string) =>
  api.request<BrowsingHistoryPage>('/history', { query: contextQuery({ country, language }) })
export const changeBrowsingHistory = (api: CustomerAccountApi, body: BrowsingHistoryChange) =>
  api.request<{ ok: true }>('/history', { method: 'POST', body })
