import type { CustomerOrder, CustomerOrderFinancialStatus, OrderRequest } from '~~/types/customer-order'

type Money = { amount: string; currencyCode: string }
type Connection<T> = { nodes: T[]; pageInfo?: { hasNextPage: boolean; endCursor?: string | null } }
export interface CustomerOrderDTO {
  id: string; name: string; createdAt: string; cancelledAt: string | null; customer?: { id: string } | null
  financialStatus: string | null; fulfillmentStatus: string; totalPrice: Money
  statusPageUrl?: string | null
  paymentInformation?: { paymentCollectionUrl: string | null } | null
  shippingAddress?: { firstName?: string | null; lastName?: string | null; company?: string | null; address1?: string | null; address2?: string | null; city?: string | null; zoneCode?: string | null; territoryCode?: string | null; zip?: string | null; phoneNumber?: string | null } | null
  lineItems: Connection<{ id: string; title: string; variantTitle: string | null; quantity: number; refundableQuantity: number; price: Money | null; image: { url: string } | null; productId: string | null; variantId: string | null }>
  fulfillments: Connection<{ id: string; status: string; createdAt: string; estimatedDeliveryAt: string | null; trackingInformation: { number: string | null; url: string | null; company: string | null }[]; fulfillmentLineItems: Connection<{ quantity: number; lineItem: { id: string } }> }>
  returns: Connection<{ id: string; status: string }>
  refunds: { id: string; createdAt: string; totalRefunded: Money }[]
}
export function safeShopifyUrl(value: string | null | undefined): string | null {
  try { const url = new URL(value || ''); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null } catch { return null }
}
const FINANCIAL_STATUSES = new Set<CustomerOrderFinancialStatus>(['PAID', 'AUTHORIZED', 'PENDING', 'PARTIALLY_PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'VOIDED', 'EXPIRED'])
export function normalizeCustomerOrderFinancialStatus(value: unknown): CustomerOrderFinancialStatus {
  return typeof value === 'string' && FINANCIAL_STATUSES.has(value as CustomerOrderFinancialStatus) ? value as CustomerOrderFinancialStatus : 'UNKNOWN'
}
export function mapMerchantOrderContext(order: { customer: { id: string } | null; name: string; displayFinancialStatus?: string; displayFulfillmentStatus?: string; totalPriceSet: { presentmentMoney: { amount: string; currencyCode: string } } }): OrderRequest['merchantContext'] {
  return { customerId: order.customer?.id || '', orderNumber: order.name, paymentStatus: order.displayFinancialStatus || 'UNKNOWN', fulfillmentStatus: order.displayFulfillmentStatus || 'UNKNOWN', total: Number(order.totalPriceSet.presentmentMoney.amount), currency: order.totalPriceSet.presentmentMoney.currencyCode }
}
export function mapCustomerOrder(dto: CustomerOrderDTO, trustedOrderUrl: (value: unknown) => string | null = () => null): CustomerOrder {
  const address = dto.shippingAddress
  const complete = !dto.lineItems.pageInfo?.hasNextPage && !dto.fulfillments.pageInfo?.hasNextPage && !dto.returns.pageInfo?.hasNextPage
    && dto.fulfillments.nodes.every(item => !item.fulfillmentLineItems.pageInfo?.hasNextPage)
  const eligible = complete && !dto.cancelledAt
  const review = { eligible, mode: 'review' as const, reason: eligible ? 'Merchant review required.' : 'This order requires assistance from support.' }
  const paymentStatus = normalizeCustomerOrderFinancialStatus(dto.financialStatus)
  return {
    id: dto.id, number: dto.name, createdAt: dto.createdAt, currency: dto.totalPrice.currencyCode, total: Number(dto.totalPrice.amount),
    paymentStatus, fulfillmentStatus: dto.fulfillmentStatus, cancelledAt: dto.cancelledAt,
    statusPageUrl: trustedOrderUrl(dto.statusPageUrl),
    paymentUrl: eligible && ['PENDING', 'PARTIALLY_PAID'].includes(paymentStatus) ? trustedOrderUrl(dto.paymentInformation?.paymentCollectionUrl) : null,
    shippingAddress: address ? { firstName: address.firstName || '', lastName: address.lastName || '', company: address.company || '', address1: address.address1 || '', address2: address.address2 || '', city: address.city || '', provinceCode: address.zoneCode || '', countryCode: address.territoryCode || '', zip: address.zip || '', phone: address.phoneNumber || '', isDefault: false } : null,
    lines: dto.lineItems.nodes.map(item => ({ id: item.id, title: item.title, variantTitle: item.variantTitle || '', quantity: item.quantity, refundableQuantity: item.refundableQuantity, price: Number(item.price?.amount || 0), image: safeShopifyUrl(item.image?.url) || '', productId: item.productId, variantId: item.variantId })),
    fulfillments: dto.fulfillments.nodes.map(item => ({ id: item.id, status: item.status, createdAt: item.createdAt, estimatedDeliveryAt: item.estimatedDeliveryAt, receivedAt: null, tracking: item.trackingInformation.map(info => ({ number: info.number || '', company: info.company || '', url: safeShopifyUrl(info.url) || '' })), lines: item.fulfillmentLineItems.nodes.map(line => ({ lineItemId: line.lineItem.id, quantity: line.quantity })) })),
    returns: dto.returns.nodes, refunds: dto.refunds.map(item => ({ id: item.id, createdAt: item.createdAt, amount: Number(item.totalRefunded.amount), currency: item.totalRefunded.currencyCode })),
    actions: { cancel: { ...review }, change_address: { ...review }, return: { ...review }, refund: { ...review }, exchange: { ...review }, confirm_receipt: { eligible: complete && dto.fulfillments.nodes.some(item => item.status === 'SUCCESS'), mode: 'declaration', reason: 'Record your receipt of an individual parcel.' } }, requests: [],
  }
}
