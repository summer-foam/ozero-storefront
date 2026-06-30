import type { CheckoutPaymentProvider } from '~~/types/checkout'
import type { PaymentSession, PaymentStatusResult } from '~~/types/payment'
import { DEFAULT_CURRENCY } from '~~/utils/currency.config'
import { normalizeCurrencyCode } from '~~/utils/price'

function finiteNumber(value: unknown): number | undefined {
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function unwrapData(raw: any): any {
  if (raw && typeof raw === 'object' && 'data' in raw && ('msg' in raw || 'code' in raw || 'httpStatusCode' in raw)) {
    return raw.data
  }
  return raw
}

export function mapPaymentSession(raw: any, provider: CheckoutPaymentProvider, mode: 'standard' | 'express' = 'express'): PaymentSession {
  const data = unwrapData(raw)
  const isBarePaymentId = typeof data === 'string'

  return {
    provider,
    mode,
    paymentId: String(isBarePaymentId ? data : data?.paymentId ?? data?.stripeId ?? data?.paypalId ?? data?.orderID ?? ''),
    orderCode: String(isBarePaymentId ? '' : data?.orderCode ?? data?.securityCode ?? ''),
    redirectUrl: String(isBarePaymentId ? '' : data?.redirectUrl ?? data?.approvalUrl ?? ''),
    clientSecret: String(isBarePaymentId ? '' : data?.clientSecret ?? data?.piClientSecret ?? ''),
    ...(isBarePaymentId || !data?.csClientSecret ? {} : { sessionClientSecret: String(data.csClientSecret) }),
    status: String(isBarePaymentId ? 'created' : data?.status ?? 'created'),
    mock: Boolean(!isBarePaymentId && data?.mock),
  }
}

export function mapPaymentStatus(raw: any, provider: CheckoutPaymentProvider): PaymentStatusResult {
  const data = unwrapData(raw)
  const paymentId = String(data?.paymentId ?? data?.paymentIntentId ?? data?.paypalId ?? '')
  return {
    provider,
    ...(paymentId ? { paymentId } : {}),
    status: String(data?.status ?? 'unknown'),
    orderNumber: String(data?.orderNum ?? data?.orderNumber ?? ''),
    email: String(data?.email ?? ''),
    ...(finiteNumber(data?.amount) != null ? { amount: finiteNumber(data?.amount) } : {}),
    currency: normalizeCurrencyCode(data?.currency ?? DEFAULT_CURRENCY),
    ...(data?.created ? { createdAt: String(data.created) } : {}),
    mock: Boolean(data?.mock),
  }
}
