import type {
  OrderActionAvailability,
  OrderAddress,
  OrderDetail,
  OrderLineItem,
  OrderListResult,
  OrderStatusKind,
  OrderSummary,
  OrderTotals,
} from '~~/types/order'
import { DEFAULT_CURRENCY } from '~~/utils/currency.config'
import { normalizeCurrencyCode } from '~~/utils/price'

type BackendRecord = Record<string, unknown>

function isRecord(value: unknown): value is BackendRecord {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function asRecord(value: unknown): BackendRecord {
  return isRecord(value) ? value : {}
}

function finiteNumber(value: unknown, fallback = 0): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function unwrapData(raw: unknown): unknown {
  if (isRecord(raw) && 'data' in raw) {
    return raw.data
  }
  return raw
}

function normalizedStatusText(value: unknown): string {
  return String(value ?? '').trim().toLowerCase()
}

function mapStatusKind(statusCode: number, status: string): OrderStatusKind {
  const text = normalizedStatusText(status)

  if (/pending|unpaid|awaiting payment|wait(ing)? pay|to pay/.test(text)) return 'pending_payment'
  if (/shipped|awaiting receipt|to receive|in transit|delivered/.test(text)) return 'delivered'
  if (/complete|finished|fulfilled/.test(text)) return 'completed'
  if (/cancel|closed|failed|refunded/.test(text)) return 'cancelled'
  if (/paid|payment received|processing|confirmed/.test(text)) return 'processing'

  // TODO: Replace these fallback status-code assumptions once live Tarbo order status values are verified.
  if (statusCode === 0) return 'pending_payment'
  if (statusCode === 1) return 'processing'
  if (statusCode === 2) return 'delivered'
  if (statusCode === 3 || statusCode === 4) return 'completed'
  if (statusCode === 5) return 'cancelled'
  return 'unknown'
}

function actionAvailability(statusKind: OrderStatusKind): OrderActionAvailability {
  return {
    canContinuePayment: statusKind === 'pending_payment',
    canConfirmReceipt: statusKind === 'shipped' || statusKind === 'delivered',
    canRequestAfterSales: statusKind === 'delivered' || statusKind === 'completed',
  }
}

function mapOrderAddress(raw: unknown): OrderAddress {
  const data = asRecord(raw)
  const shippingAddress = asRecord(data.shippingAddress)

  return {
    country: String(data.shoppingCountry ?? shippingAddress.country ?? ''),
    firstName: String(data.shoppingFirstName ?? shippingAddress.firstName ?? ''),
    lastName: String(data.shoppingLastName ?? shippingAddress.lastName ?? ''),
    address1: String(data.shoppingAddress ?? shippingAddress.address ?? ''),
    address2: String(data.shoppingApartment ?? shippingAddress.apartment ?? ''),
    city: String(data.shoppingCity ?? shippingAddress.city ?? ''),
    state: String(data.shoppingProvince ?? shippingAddress.province ?? ''),
    zipCode: String(data.shoppingPostcode ?? shippingAddress.postcode ?? ''),
    phone: String(data.shoppingTEL ?? shippingAddress.tel ?? ''),
  }
}

function mapOrderTotals(raw: unknown): OrderTotals {
  const data = asRecord(raw)

  return {
    subtotal: finiteNumber(data.subtotal ?? data.productTotalPrice),
    discount: finiteNumber(data.totalDiscountsPirce ?? data.totalDiscountsPrice ?? data.couponDiscounts),
    shipping: finiteNumber(data.shipFee ?? data.shipping ?? data.shippingFee),
    paymentFee: finiteNumber(data.paymentHandFee ?? data.paymentFee),
    total: finiteNumber(data.totalPrice ?? data.realTotalPrice ?? data.total),
  }
}

function mapOrderItem(raw: unknown, currency: string, index: number): OrderLineItem {
  const data = asRecord(raw)
  const quantity = finiteNumber(data.quantity ?? data.qty, 1)
  const price = finiteNumber(data.discountPrice ?? data.price ?? data.originalPrice)

  return {
    id: String(data.id ?? data.skuId ?? data.productId ?? index),
    productId: String(data.productId ?? ''),
    skuId: String(data.skuId ?? ''),
    title: String(data.productName ?? data.title ?? ''),
    variant: String(data.skuName ?? data.keyName ?? ''),
    image: String(data.productImage ?? data.coverImg ?? data.image ?? ''),
    quantity,
    price,
    lineTotal: finiteNumber(data.actualTotalPrice ?? data.lineTotal, price * quantity),
    currency,
  }
}

function orderItems(raw: unknown): BackendRecord[] {
  const data = asRecord(raw)
  const keys = ['orderDetailResponses', 'orderDetailResponse', 'orderDetails', 'productInfo']
  const items = keys.map((key) => data[key]).find(Array.isArray)
  return Array.isArray(items) ? items.filter(isRecord) : []
}

export function mapOrderSummary(raw: unknown): OrderSummary {
  const data = asRecord(raw)
  const currency = normalizeCurrencyCode(String(data.currency ?? data.priceType ?? DEFAULT_CURRENCY))
  const items = orderItems(data).map((item, index) => mapOrderItem(item, currency, index))
  const status = String(data.orderStateText ?? data.status ?? '')
  const statusCode = finiteNumber(data.orderState)
  const statusKind = mapStatusKind(statusCode, status)

  return {
    id: String(data.id ?? ''),
    orderNumber: String(data.orderNum ?? data.orderNumber ?? ''),
    status,
    statusCode,
    statusKind,
    actions: actionAvailability(statusKind),
    createdAt: String(data.createDate ?? data.createdAt ?? ''),
    totalQuantity: finiteNumber(data.totalQuantity ?? items.reduce((sum, item) => sum + item.quantity, 0)),
    total: finiteNumber(data.realTotalPrice ?? data.totalPrice ?? data.total),
    currency,
    currencySign: String(data.currencySign ?? data.currencySymbol ?? ''),
    items,
  }
}

export function mapOrderList(raw: unknown): OrderListResult {
  const data = asRecord(unwrapData(raw))
  const orders = Array.isArray(data.orderViewResponses) ? data.orderViewResponses.filter(isRecord) : []

  return {
    orders: orders.map(mapOrderSummary),
    pageCount: finiteNumber(data.pageCount),
    totalCount: finiteNumber(data.totalCount),
  }
}

export function mapOrderDetail(raw: unknown): OrderDetail {
  const data = asRecord(unwrapData(raw))
  const currency = normalizeCurrencyCode(String(data.currency ?? data.priceType ?? DEFAULT_CURRENCY))
  const items = orderItems(data)
  const status = String(data.orderStateText ?? data.status ?? '')
  const statusCode = finiteNumber(data.orderState)
  const statusKind = mapStatusKind(statusCode, status)

  return {
    orderNumber: String(data.orderNum ?? data.orderNumber ?? ''),
    email: String(data.email ?? ''),
    status,
    statusCode,
    statusKind,
    actions: actionAvailability(statusKind),
    paymentType: String(data.paymentType ?? ''),
    shippingMethod: String(data.shipMethod ?? data.shippingMethods ?? ''),
    currency,
    currencySign: String(data.currencySign ?? data.currencySymbol ?? ''),
    totals: mapOrderTotals(data),
    shippingAddress: mapOrderAddress(data),
    items: items.map((item, index) => mapOrderItem(item, currency, index)),
  }
}
