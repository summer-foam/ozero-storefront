import type { ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { mapBrowsingHistory, type HistoryMetafield } from '~~/services/adapters/browsing-history.adapter'
import { applyHistoryChange } from '~~/utils/browsing-history'
import type { BrowsingHistoryChange, BrowsingHistoryEntry } from '~~/types/browsing-history'

export const HISTORY_QUERY = `query CustomerBrowsingHistory($id: ID!) {
  customer(id: $id) { id history: metafield(key: "browsing_history") { jsonValue compareDigest type } }
}`
export const HISTORY_MUTATION = `mutation UpdateBrowsingHistory($metafields: [MetafieldsSetInput!]!) {
  metafieldsSet(metafields: $metafields) { metafields { jsonValue compareDigest type } userErrors { code } }
}`

export async function readBrowsingHistory(customerId: string, client: ShopifyAdminClient) {
  if (!/^gid:\/\/shopify\/Customer\/[1-9]\d*$/.test(customerId)) throw new CustomerAuthError(401, 'Please sign in again.')
  const result = await client.request<{ customer: { id: string; history: HistoryMetafield | null } | null }>(HISTORY_QUERY, { id: customerId })
  if (result.customer?.id !== customerId) throw new Error('Customer unavailable')
  return mapBrowsingHistory(result.customer.history)
}

export async function updateBrowsingHistory(customerId: string, change: BrowsingHistoryChange, client: ShopifyAdminClient, now = Date.now()): Promise<BrowsingHistoryEntry[]> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await readBrowsingHistory(customerId, client)
    const entries = applyHistoryChange(current.entries, change, now)
    if (JSON.stringify(entries) === JSON.stringify(current.entries)) return entries
    const response = await client.request<{ metafieldsSet: { metafields: HistoryMetafield[] | null; userErrors: { code: string }[] } }>(HISTORY_MUTATION, {
      metafields: [{ ownerId: customerId, key: 'browsing_history', type: 'json', value: JSON.stringify(entries), compareDigest: current.digest }],
    })
    const result = response.metafieldsSet
    if (result?.userErrors?.length && result.userErrors.every(error => ['INVALID_COMPARE_DIGEST', 'STALE_OBJECT'].includes(error.code))) continue
    if (!result || !Array.isArray(result.userErrors) || result.userErrors.length || result.metafields?.length !== 1) throw new Error('History update failed')
    return mapBrowsingHistory(result.metafields[0]!).entries
  }
  throw new CustomerAuthError(409, 'History changed on another device. Please reload and try again.')
}
