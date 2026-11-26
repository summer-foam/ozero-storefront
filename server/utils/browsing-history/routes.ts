import { defineEventHandler, getHeader, getQuery } from 'h3'
import { assertCustomerOrigin, customerRouteError, privateCustomerResponse, requireBoundCustomerSession } from '../shopify/customer-session'
import { CustomerAuthError } from '../shopify/customer-auth'
import { parseShopifyCatalogRequest, ShopifyCatalogInputError } from '../shopify/catalog'
import { parseHistoryChange } from '~~/utils/browsing-history'
import type { BrowsingHistoryChange, BrowsingHistoryEntry, BrowsingHistoryPage } from '~~/types/browsing-history'
import type { WishlistProducts } from '~~/types/wishlist'

interface HistoryDependencies {
  read(customerId: string): Promise<{ entries: BrowsingHistoryEntry[] }>
  update(customerId: string, change: BrowsingHistoryChange): Promise<BrowsingHistoryEntry[]>
  products(ids: string[], context: { country?: string; language?: string }): Promise<WishlistProducts>
  allowedCountries?: (country: unknown) => Promise<ReadonlySet<string> | undefined>
}

export function createHistoryHandlers(deps: HistoryDependencies) {
  return {
    read: defineEventHandler(async (event): Promise<BrowsingHistoryPage | undefined> => {
      privateCustomerResponse(event)
      try {
        const session = await requireBoundCustomerSession(event)
        const query = getQuery(event)
        if (Object.keys(query).some(key => !['country', 'language'].includes(key))) throw new CustomerAuthError(400, 'Invalid history request.')
        const allowedCountries = deps.allowedCountries ? await deps.allowedCountries(query.country) : undefined
        const context = parseShopifyCatalogRequest(
          { operation: 'products', country: query.country, language: query.language },
          allowedCountries ? { allowedCountries } : {},
        )
        const { entries } = await deps.read(session.user.id)
        const resolved = await deps.products(entries.map(entry => entry.productId), { country: context.country, language: context.language })
        const products = new Map(resolved.products.map(product => [product.id, product]))
        return { items: entries.map(entry => ({ ...entry, product: products.get(entry.productId) ?? null })) }
      } catch (error) {
        if (error instanceof ShopifyCatalogInputError) throw new CustomerAuthError(400, 'Invalid storefront market.')
        return customerRouteError(error)
      }
    }),
    write: defineEventHandler(async event => {
      privateCustomerResponse(event)
      try {
        assertCustomerOrigin(event)
        const session = await requireBoundCustomerSession(event)
        if (getHeader(event, 'content-type')?.split(';')[0]?.trim() !== 'application/json') throw new CustomerAuthError(415, 'JSON is required.')
        const stream = event.node.req
        if (Number(getHeader(event, 'content-length')) > 2048) { stream.resume(); throw new CustomerAuthError(413, 'Request is too large.') }
        const chunks: Buffer[] = []
        let size = 0
        for await (const value of stream.iterator({ destroyOnReturn: false })) {
          const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value)
          size += chunk.length
          if (size > 2048) { stream.resume(); throw new CustomerAuthError(413, 'Request is too large.') }
          chunks.push(chunk)
        }
        let change: BrowsingHistoryChange
        try { change = parseHistoryChange(JSON.parse(Buffer.concat(chunks).toString('utf8'))) }
        catch { throw new CustomerAuthError(400, 'Invalid history request.') }
        await deps.update(session.user.id, change)
        return { ok: true }
      } catch (error) { return customerRouteError(error) }
    }),
  }
}
