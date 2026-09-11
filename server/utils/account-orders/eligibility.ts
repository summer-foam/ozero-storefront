import { CustomerAuthError } from '../shopify/customer-auth'

export interface AdminOrderState {
  id: string
  customer: { id: string } | null
  cancelledAt?: string | null
  displayFinancialStatus?: string
  displayFulfillmentStatus?: string
  transactions?: { kind: string; status: string }[]
  fulfillments?: { id?: string; status?: string }[]
  returns?: { nodes: { id?: string; status?: string }[]; pageInfo: { hasNextPage: boolean } } | null
  fulfillmentOrders?: { nodes: { status: string; requestStatus: string; fulfillmentHolds: unknown[]; assignedLocation: { location: { fulfillmentService: unknown } | null } }[]; pageInfo: { hasNextPage: boolean } } | null
  shippingAddress?: { countryCodeV2: string | null; provinceCode: string | null; zip: string | null } | null
}
export function assertOrderOwner(order: AdminOrderState | null, customerId: string): asserts order is AdminOrderState {
  if (!order || !/^gid:\/\/shopify\/Customer\/\d+$/.test(customerId) || order.customer?.id !== customerId) throw new CustomerAuthError(404, 'Order not found.')
}
export function unlockedFulfillment(order: AdminOrderState, manualVerified: boolean): boolean {
  const orders = order.fulfillmentOrders
  return manualVerified && order.cancelledAt === null && order.displayFulfillmentStatus === 'UNFULFILLED'
    && !!order.fulfillments && order.fulfillments.length === 0 && !!orders && !orders.pageInfo.hasNextPage && orders.nodes.length > 0
    && orders.nodes.every(item => item.status === 'OPEN' && item.requestStatus === 'UNSUBMITTED' && item.fulfillmentHolds.length === 0
      && !!item.assignedLocation.location && item.assignedLocation.location.fulfillmentService === null)
    && !!order.returns && !order.returns.pageInfo.hasNextPage && order.returns.nodes.every(item => ['CLOSED', 'CANCELED', 'DECLINED'].includes(item.status || ''))
}
export function automaticCancellation(order: AdminOrderState, manualVerified: boolean) {
  return unlockedFulfillment(order, manualVerified) && ['PENDING', 'VOIDED', 'EXPIRED'].includes(order.displayFinancialStatus || '')
    && !!order.transactions && order.transactions.length < 100 && order.transactions.every(tx => ['FAILURE', 'ERROR'].includes(tx.status) || tx.kind === 'VOID')
}
export function automaticAddressChange(order: AdminOrderState, address: { countryCode?: string; provinceCode?: string; zip?: string }, manualVerified: boolean) {
  const original = order.shippingAddress
  return unlockedFulfillment(order, manualVerified) && !!original?.countryCodeV2 && !!original.zip
    && original.countryCodeV2 === address.countryCode && (original.provinceCode || '') === (address.provinceCode || '')
    && original.zip.trim().toUpperCase() === address.zip?.trim().toUpperCase()
}
