import { defineEventHandler, getQuery } from 'h3'
import { requireMerchantClient } from '~~/server/utils/shopify/merchant-auth'
import { privateCustomerResponse, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { orderRuntime } from '~~/server/utils/account-orders/runtime'
import { publicOrderRequest } from '~~/server/utils/account-orders/ledger'
import { mapMerchantOrderContext } from '~~/services/adapters/customer-order.adapter'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'

export default defineEventHandler(async event => {
  privateCustomerResponse(event)
  try {
    const client = await requireMerchantClient(event)
    const { ledger, service, config } = orderRuntime(undefined, client)
    const requests = []
    // Read each order with this staff member's ONLINE token before exposing private request data.
    const records = await ledger.list()
    const cursor = getQuery(event).after
    const offset = typeof cursor === 'string' ? Math.max(0, records.findIndex(record => record.id === cursor) + 1) : 0
    const page = records.slice(offset, offset + 20)
    for (const record of page) {
      try {
        const order = await service.owned(client, record.customerId, record.orderId)
        const request = publicOrderRequest(record)
        request.adminUrl = `https://${config.storeDomain}/admin/orders/${record.orderId.split('/').pop()}`
        request.merchantContext = mapMerchantOrderContext(order)
        requests.push(request)
      } catch (error) {
        // A missing/inaccessible order is private, but an expired token or an
        // upstream outage is not an empty request queue.
        if (!(error instanceof CustomerAuthError && error.statusCode === 404)) throw error
      }
    }
    return { requests, pageInfo: { hasNextPage: offset + 20 < records.length, endCursor: page.at(-1)?.id || null } }
  } catch (error) { return customerRouteError(error) }
})
