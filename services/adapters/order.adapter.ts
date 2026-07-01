import type { OrderAddress, OrderDetail, OrderLineItem, OrderTotals } from '~~/types/order'
import { DEFAULT_CURRENCY } from '~~/utils/currency.config'
import { normalizeCurrencyCode } from '~~/utils/price'

function finiteNumber(value: unknown, fallback = 0): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function unwrapData(raw: any): any {
  if (raw && typeof raw === 'object' && 'data' in raw && ('msg' in raw || 'code' in raw || 'httpStatusCode' in raw)) {
    return raw.data
  }
  return raw
}

function mapOrderAddress(data: any): OrderAddress {
  return {
    country: String(data?.shoppingCountry ?? data?.shippingAddress?.country ?? ''),
    firstName: String(data?.shoppingFirstName ?? data?.shippingAddress?.firstName ?? ''),
    lastName: String(data?.shoppingLastName ?? data?.shippingAddress?.lastName ?? ''),
    address1: String(data?.shoppingAddress ?? data?.shippingAddress?.address ?? ''),
    address2: String(data?.shoppingApartment ?? data?.shippingAddress?.apartment ?? ''),
    city: String(data?.shoppingCity ?? data?.shippingAddress?.city ?? ''),
    state: String(data?.shoppingProvince ?? data?.shippingAddress?.province ?? ''),
    zipCode: String(data?.shoppingPostcode ?? data?.shippingAddress?.postcode ?? ''),
    phone: String(data?.shoppingTEL ?? data?.shippingAddress?.tel ?? ''),
  }
}

function mapOrderTotals(data: any): OrderTotals {
  return {
    subtotal: finiteNumber(data?.subtotal ?? data?.productTotalPrice),
    discount: finiteNumber(data?.totalDiscountsPirce ?? data?.totalDiscountsPrice ?? data?.couponDiscounts),
    shipping: finiteNumber(data?.shipFee ?? data?.shipping ?? data?.shippingFee),
    paymentFee: finiteNumber(data?.paymentHandFee ?? data?.paymentFee),
    total: finiteNumber(data?.totalPrice ?? data?.realTotalPrice ?? data?.total),
  }
}

function mapOrderItem(raw: any, currency: string, index: number): OrderLineItem {
  const quantity = finiteNumber(raw?.quantity ?? raw?.qty, 1)
  const price = finiteNumber(raw?.discountPrice ?? raw?.price ?? raw?.originalPrice)
  return {
    id: String(raw?.id ?? raw?.skuId ?? raw?.productId ?? index),
    productId: String(raw?.productId ?? ''),
    skuId: String(raw?.skuId ?? ''),
    title: String(raw?.productName ?? raw?.title ?? ''),
    variant: String(raw?.skuName ?? raw?.keyName ?? ''),
    image: String(raw?.productImage ?? raw?.coverImg ?? raw?.image ?? ''),
    quantity,
    price,
    lineTotal: finiteNumber(raw?.actualTotalPrice ?? raw?.lineTotal, price * quantity),
    currency,
  }
}

export function mapOrderDetail(raw: any): OrderDetail {
  const data = unwrapData(raw)
  const currency = normalizeCurrencyCode(data?.currency ?? data?.priceType ?? DEFAULT_CURRENCY)
  const items = Array.isArray(data?.orderDetailResponses)
    ? data.orderDetailResponses
    : Array.isArray(data?.orderDetailResponse)
      ? data.orderDetailResponse
      : Array.isArray(data?.productInfo)
        ? data.productInfo
        : []

  return {
    orderNumber: String(data?.orderNum ?? data?.orderNumber ?? ''),
    email: String(data?.email ?? ''),
    status: String(data?.orderStateText ?? data?.status ?? ''),
    statusCode: finiteNumber(data?.orderState),
    paymentType: String(data?.paymentType ?? ''),
    shippingMethod: String(data?.shipMethod ?? data?.shippingMethods ?? ''),
    currency,
    currencySign: String(data?.currencySign ?? data?.currencySymbol ?? ''),
    totals: mapOrderTotals(data),
    shippingAddress: mapOrderAddress(data),
    items: items.filter(Boolean).map((item: any, index: number) => mapOrderItem(item, currency, index)),
  }
}
