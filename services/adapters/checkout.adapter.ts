import type { CheckoutAddress, CheckoutShippingMethod, CheckoutSummary } from '~~/types/checkout'
import { DEFAULT_CURRENCY } from '~~/utils/currency.config'
import { normalizeCurrencyCode } from '~~/utils/price'

function finiteNumber(value: unknown, fallback = 0): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function optionalFiniteNumber(value: unknown): number | undefined {
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function unwrapData(raw: any): any {
  if (raw && typeof raw === 'object' && 'data' in raw && ('msg' in raw || 'code' in raw || 'httpStatusCode' in raw)) {
    return raw.data
  }
  return raw
}

export function mapCheckoutSummary(raw: any): CheckoutSummary {
  const data = unwrapData(raw)
  const handlingFees = data?.handlingFees
  const currency = normalizeCurrencyCode(data?.currency ?? data?.priceType ?? data?.currencyName ?? DEFAULT_CURRENCY)

  return {
    subtotal: finiteNumber(data?.subtotal ?? data?.shoppingCartOriginalPrice ?? data?.productTotalPrice),
    discount: finiteNumber(data?.discount ?? data?.shoppingCartDiscount ?? data?.couponDiscounts),
    shipping: finiteNumber(data?.shipping ?? data?.shippingFee ?? data?.shipFee),
    tax: finiteNumber(data?.tax ?? data?.estimatedTaxes),
    total: finiteNumber(data?.total ?? data?.shoppingCartTotalAmount ?? data?.totalPrice),
    currency,
    ...(handlingFees
      ? {
          handlingFees: {
            paypal: finiteNumber(handlingFees.paypal),
            stripe: finiteNumber(handlingFees.stripe),
          },
        }
      : {}),
  }
}

export function mapCheckoutAddress(raw: any): CheckoutAddress {
  const data = unwrapData(raw)
  return {
    country: String(data?.country ?? data?.countryRegion ?? ''),
    firstName: String(data?.firstName ?? ''),
    lastName: String(data?.lastName ?? ''),
    address1: String(data?.address ?? data?.address1 ?? ''),
    address2: String(data?.apartment ?? data?.address2 ?? data?.location ?? ''),
    city: String(data?.city ?? ''),
    state: String(data?.state ?? data?.province ?? data?.regionState ?? ''),
    zipCode: String(data?.zipCode ?? data?.postcode ?? data?.postalCode ?? ''),
    phone: String(data?.phone ?? data?.tel ?? ''),
  }
}

export function mapCheckoutShippingMethods(raw: any): CheckoutShippingMethod[] {
  const data = unwrapData(raw)
  if (!Array.isArray(data)) return []

  return data
    .filter(Boolean)
    .map((method: any) => ({
      id: String(method?.id ?? ''),
      label: String(method?.name ?? method?.label ?? ''),
      description: String(method?.deliveryTime ?? method?.description ?? ''),
      price: finiteNumber(method?.price),
      ...(optionalFiniteNumber(method?.shortDeliveryTime) != null ? { minDays: optionalFiniteNumber(method?.shortDeliveryTime) } : {}),
      ...(optionalFiniteNumber(method?.longDeliveryTime) != null ? { maxDays: optionalFiniteNumber(method?.longDeliveryTime) } : {}),
      ...(optionalFiniteNumber(method?.shippingType) != null ? { shippingType: optionalFiniteNumber(method?.shippingType) } : {}),
      ...(optionalFiniteNumber(method?.supportedCountriesId) != null ? { supportedCountriesId: optionalFiniteNumber(method?.supportedCountriesId) } : {}),
    }))
}
