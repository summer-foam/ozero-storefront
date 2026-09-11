import { requestCustomerAccount } from './customer-account'
import { mapCustomerOrder, type CustomerOrderDTO } from '../adapters/customer-order.adapter'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { customerConfig } from '~~/server/utils/shopify/customer-session'
import { trustedShopifyUrl } from '~~/config/shopify-urls'
import type { CustomerOrderPage, OrderActionInput } from '~~/types/customer-order'

export const CUSTOMER_ORDER_FIELDS = `fragment AccountOrder on Order {
  id name createdAt cancelledAt financialStatus fulfillmentStatus statusPageUrl totalPrice { amount currencyCode }
  customer { id }
  paymentInformation { paymentCollectionUrl }
  shippingAddress { firstName lastName company address1 address2 city zoneCode territoryCode zip phoneNumber }
  lineItems(first: 50, after: $lineAfter) { nodes { id title variantTitle quantity refundableQuantity price { amount currencyCode } image { url } productId variantId } pageInfo { hasNextPage endCursor } }
  fulfillments(first: 10, after: $fulfillmentAfter) { nodes { id status createdAt estimatedDeliveryAt trackingInformation { number url company } fulfillmentLineItems(first: 20) { nodes { quantity lineItem { id } } pageInfo { hasNextPage endCursor } } } pageInfo { hasNextPage endCursor } }
  returns(first: 50, after: $returnAfter) { nodes { id status } pageInfo { hasNextPage endCursor } }
  refunds { id createdAt totalRefunded { amount currencyCode } }
}`
export const CUSTOMER_ORDERS_QUERY = `query AccountOrders($after: String) { customer { orders(first: 20, after: $after, reverse: true, sortKey: PROCESSED_AT) { nodes {
  id name createdAt cancelledAt financialStatus fulfillmentStatus statusPageUrl totalPrice { amount currencyCode }
  paymentInformation { paymentCollectionUrl }
  lineItems(first: 1) { nodes { id title variantTitle quantity refundableQuantity price { amount currencyCode } image { url } productId variantId } pageInfo { hasNextPage } }
  fulfillments(first: 1) { nodes { id status createdAt estimatedDeliveryAt trackingInformation { number url company } fulfillmentLineItems(first: 1) { nodes { quantity lineItem { id } } pageInfo { hasNextPage } } } pageInfo { hasNextPage } }
  returns(first: 1) { nodes { id status } pageInfo { hasNextPage } }
  refunds { id createdAt totalRefunded { amount currencyCode } }
} pageInfo { hasNextPage endCursor } } } }`
export const CUSTOMER_ORDER_QUERY = `query AccountOrderDetail($id: ID!, $lineAfter: String, $fulfillmentAfter: String, $returnAfter: String) { order(id: $id) { ...AccountOrder } } ${CUSTOMER_ORDER_FIELDS}`
export const CUSTOMER_PARCEL_QUERY = `query AccountParcelLines($id: ID!, $query: String!, $after: String) { order(id: $id) { id customer { id } fulfillments(first: 1, query: $query) { nodes { id fulfillmentLineItems(first: 100, after: $after) { nodes { quantity lineItem { id } } pageInfo { hasNextPage endCursor } } } } } }`
export const CUSTOMER_RETURN_MUTATION = `mutation AccountReturn($orderId: ID!, $items: [RequestedLineItemInput!]!) { orderRequestReturn(orderId: $orderId, requestedLineItems: $items) { return { id status } userErrors { field message code } } }`

export async function listCustomerOrders(accessToken: string, after?: string): Promise<CustomerOrderPage> {
  if (after && after.length > 2048) throw new CustomerAuthError(400, 'Invalid cursor.')
  const result = await requestCustomerAccount<{ customer: { orders: { nodes: CustomerOrderDTO[]; pageInfo: CustomerOrderPage['pageInfo'] } } }>(accessToken, CUSTOMER_ORDERS_QUERY, { after: after || null })
  const config = customerConfig()
  const validateOrderUrl = (value: unknown) => trustedShopifyUrl(value, config.storeDomain, String(config.checkoutAllowedHosts ?? ''))
  return { orders: result.customer.orders.nodes.map(order => mapCustomerOrder(order, validateOrderUrl)), pageInfo: result.customer.orders.pageInfo }
}
export async function readCustomerOrder(accessToken: string, customerId: string, id: string) {
  const result = await requestCustomerAccount<{ order: CustomerOrderDTO | null }>(accessToken, CUSTOMER_ORDER_QUERY, { id })
  if (!result.order || result.order.id !== id || result.order.customer?.id !== customerId) throw new CustomerAuthError(404, 'Order not found.')
  const dto = result.order
  for (let page = 0; [dto.lineItems, dto.fulfillments, dto.returns].some(connection => connection.pageInfo?.hasNextPage); page++) {
    if (page > 100) throw new CustomerAuthError(502, 'This order is too large to load. Contact support.')
    const variables = { id, lineAfter: dto.lineItems.pageInfo?.endCursor, fulfillmentAfter: dto.fulfillments.pageInfo?.endCursor, returnAfter: dto.returns.pageInfo?.endCursor }
    const next = await requestCustomerAccount<{ order: CustomerOrderDTO | null }>(accessToken, CUSTOMER_ORDER_QUERY, variables)
    if (!next.order || next.order.id !== id || next.order.customer?.id !== customerId) throw new CustomerAuthError(404, 'Order not found.')
    for (const key of ['lineItems', 'fulfillments', 'returns'] as const) if (dto[key].pageInfo?.hasNextPage) {
      if (!dto[key].pageInfo?.endCursor) throw new CustomerAuthError(502, 'Invalid Shopify page information.')
      // Connections have different item types but share the same paginated wire structure.
      ;(dto[key].nodes as unknown[]).push(...next.order[key].nodes)
      dto[key].pageInfo = next.order[key].pageInfo
    }
  }
  for (const parcel of dto.fulfillments.nodes) for (let page = 0; parcel.fulfillmentLineItems.pageInfo?.hasNextPage; page++) {
    if (page > 100 || !parcel.fulfillmentLineItems.pageInfo.endCursor) throw new CustomerAuthError(502, 'Invalid Shopify parcel page information.')
    const next = await requestCustomerAccount<{ order: { id: string; customer?: { id: string } | null; fulfillments: { nodes: { id: string; fulfillmentLineItems: typeof parcel.fulfillmentLineItems }[] } } | null }>(accessToken, CUSTOMER_PARCEL_QUERY, { id, query: `id:${parcel.id.split('/').pop()}`, after: parcel.fulfillmentLineItems.pageInfo.endCursor })
    if (!next.order || next.order.id !== id || next.order.customer?.id !== customerId) throw new CustomerAuthError(404, 'Order not found.')
    const updated = next.order.fulfillments.nodes.find(item => item.id === parcel.id)
    if (!updated) throw new CustomerAuthError(502, 'Parcel changed while loading. Reload the order.')
    parcel.fulfillmentLineItems.nodes.push(...updated.fulfillmentLineItems.nodes)
    parcel.fulfillmentLineItems.pageInfo = updated.fulfillmentLineItems.pageInfo
  }
  const config = customerConfig()
  return mapCustomerOrder(dto, value => trustedShopifyUrl(value, config.storeDomain, String(config.checkoutAllowedHosts ?? '')))
}
export async function requestNativeReturn(accessToken: string, orderId: string, input: OrderActionInput) {
  const result = await requestCustomerAccount<{ orderRequestReturn: { return: { id: string; status: string } | null; userErrors: unknown[] } }>(accessToken, CUSTOMER_RETURN_MUTATION, {
    orderId, items: input.lines!.map(line => ({ lineItemId: line.lineItemId, quantity: line.quantity, customerNote: input.reason || 'Customer return request' })),
  })
  if (result.orderRequestReturn.userErrors.length) throw new CustomerAuthError(422, 'Shopify could not accept this return. Review the current order and return policy.')
  if (!result.orderRequestReturn.return) throw new Error('Missing return result')
  return result.orderRequestReturn.return.id
}
