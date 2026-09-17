import type { GuestOrder } from '~~/types/guest-order'

interface MoneyBag { presentmentMoney: { amount: string; currencyCode: string } }
export interface ShopifyGuestOrderIdentity { id: string; name: string; email: string | null; createdAt: string }
export interface ShopifyGuestOrder extends ShopifyGuestOrderIdentity {
  displayFinancialStatus: string | null
  displayFulfillmentStatus: string
  cancelledAt: string | null
  presentmentCurrencyCode: string
  currentSubtotalPriceSet: MoneyBag
  currentTotalDiscountsSet: MoneyBag
  currentShippingPriceSet: MoneyBag
  currentTotalTaxSet: MoneyBag
  currentTotalPriceSet: MoneyBag
  taxesIncluded: boolean
  lineItems: {
    nodes: { id: string; title: string; variantTitle: string | null; quantity: number; currentQuantity: number; originalUnitPriceSet: MoneyBag; image: { url: string } | null }[]
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
  fulfillmentsCount: { count: number; precision: string } | null
  fulfillments: { id: string; status: string; displayStatus: string | null; createdAt: string; estimatedDeliveryAt: string | null; trackingInfo: { company: string | null; number: string | null; url: string | null }[] }[]
}

function safeHttps(value: string | null | undefined): string {
  // Reject control characters before URL parsing to keep rendered links safe.
  // eslint-disable-next-line no-control-regex
  if (!value || /[\u0000-\u0020\u007f]/.test(value)) return ''
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : '' } catch { return '' }
}
function amount(bag: MoneyBag, currency: string): string {
  const money = bag?.presentmentMoney
  if (!money || money.currencyCode !== currency || !/^\d+(?:\.\d+)?$/.test(money.amount) || !Number.isFinite(Number(money.amount))) throw new Error('Invalid order money')
  return money.amount
}
const status = (value: string | null) => value?.toLowerCase() || 'unknown'

export function mapShopifyGuestOrder(raw: ShopifyGuestOrder): GuestOrder {
  const currency = raw.presentmentCurrencyCode
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Invalid order currency')
  return {
    number: raw.name, createdAt: raw.createdAt, cancelledAt: raw.cancelledAt,
    paymentStatus: status(raw.displayFinancialStatus), fulfillmentStatus: status(raw.displayFulfillmentStatus),
    currency, taxesIncluded: raw.taxesIncluded,
    totals: {
      subtotal: amount(raw.currentSubtotalPriceSet, currency), discount: amount(raw.currentTotalDiscountsSet, currency),
      shipping: amount(raw.currentShippingPriceSet, currency), tax: amount(raw.currentTotalTaxSet, currency), total: amount(raw.currentTotalPriceSet, currency),
    },
    items: raw.lineItems.nodes.map(line => ({ id: line.id, title: line.title, variant: line.variantTitle ?? '', quantity: line.quantity, currentQuantity: line.currentQuantity, unitPrice: amount(line.originalUnitPriceSet, currency), image: safeHttps(line.image?.url) })),
    shipments: raw.fulfillments.filter(parcel => parcel.status !== 'CANCELLED').map(parcel => ({
      id: parcel.id, status: parcel.status === 'SUCCESS' ? status(parcel.displayStatus) : status(parcel.status),
      createdAt: parcel.createdAt, estimatedDeliveryAt: parcel.estimatedDeliveryAt,
      tracking: parcel.trackingInfo.map(info => ({ company: info.company ?? '', number: info.number ?? '', url: safeHttps(info.url) })),
    })),
  }
}
