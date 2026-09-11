import { useRuntimeConfig } from 'nitropack/runtime'
import { createShopifyAdminClient, type ShopifyAdminClient } from '../shopify/admin'
import { customerConfig } from '../shopify/customer-session'
import { createOrderLedger } from './ledger'
import { createOrderService } from './service'
import { readCustomerOrder, requestNativeReturn } from '~~/services/shopify/customer-orders'
import { CustomerAuthError } from '../shopify/customer-auth'
import type { CustomerServerSession } from '~~/services/shopify/customer'

export function orderRuntime(session?: CustomerServerSession, onlineClient?: ShopifyAdminClient) {
  const runtime = useRuntimeConfig()
  const config = customerConfig()
  const ledger = createOrderLedger(String(runtime.accountOrdersDir || ''), String(runtime.accountOrdersSecret || runtime.customerSessionSecret || ''))
  const admin = onlineClient || createShopifyAdminClient(config)
  const service = createOrderService({ ledger, admin, manualVerified: runtime.accountOrdersManualFulfillmentVerified === true,
    async readCustomer(customerId, orderId) {
      if (!session || session.user.id !== customerId) throw new CustomerAuthError(401, 'Please sign in again.')
      return readCustomerOrder(session.accessToken, customerId, orderId)
    },
    async nativeReturn(orderId, input) {
      if (!session) throw new CustomerAuthError(401, 'Please sign in again.')
      return requestNativeReturn(session.accessToken, orderId, input)
    },
  })
  return { ledger, service, config }
}
