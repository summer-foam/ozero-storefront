import { mapShopifySizeGuide, type ShopifySizeGuideEntry } from '~~/services/adapters/shopify-size-guide.adapter'
import type { StorefrontGraphqlClient } from './storefront.client'

export const SIZE_GUIDE_QUERY = `query OzeroSizeGuide($after: String) {
  metaobjects(type: "ozero_size_guide_row", first: 100, after: $after) {
    nodes { fields { key value } }
    pageInfo { hasNextPage endCursor }
  }
}`

interface SizeGuidePayload {
  metaobjects: {
    nodes: ShopifySizeGuideEntry[]
    pageInfo: { hasNextPage: boolean; endCursor?: string | null }
  }
}

export async function fetchShopifySizeGuide(client: StorefrontGraphqlClient) {
  const entries: ShopifySizeGuideEntry[] = []
  const cursors = new Set<string>()
  let after: string | null = null
  for (;;) {
    const response: SizeGuidePayload = await client.query(SIZE_GUIDE_QUERY, { after })
    entries.push(...response.metaobjects.nodes)
    if (!response.metaobjects.pageInfo.hasNextPage) return mapShopifySizeGuide(entries)
    const next = response.metaobjects.pageInfo.endCursor
    if (!next || cursors.has(next)) throw new Error('Invalid size guide cursor')
    cursors.add(next)
    after = next
  }
}
