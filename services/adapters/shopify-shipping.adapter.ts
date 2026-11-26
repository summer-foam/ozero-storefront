import type { ShippingEstimate, ShippingGroup } from '~~/types/shipping'

export interface ShopifyShippingGroup {
  id?: string | null
  selectedDeliveryOption?: { handle?: string | null } | null
  deliveryOptions?: Array<{
    handle?: string | null
    title?: string | null
    deliveryMethodType?: string | null
    estimatedCost?: { amount?: string | number | null; currencyCode?: string | null } | null
  }> | null
}

const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/

export function unavailableShipping(
  reason: ShippingEstimate['reason'] = 'request-failed',
  currency = 'USD',
): ShippingEstimate {
  const normalizedCurrency = CURRENCY_CODE_PATTERN.test(currency) ? currency : 'USD'
  return {
    status: 'unavailable',
    source: 'shopify',
    amountCents: null,
    currency: normalizedCurrency,
    isFrom: false,
    groups: [],
    reason,
  }
}

export function mapShopifyShipping(
  raw: ShopifyShippingGroup[],
  expectedCurrency = 'USD',
): ShippingEstimate {
  const currency = expectedCurrency.trim().toUpperCase()
  if (!CURRENCY_CODE_PATTERN.test(currency)) return unavailableShipping('currency')
  if (!raw.length || raw.some(group => !group.deliveryOptions?.length)) {
    return unavailableShipping('no-options', currency)
  }

  const groups: ShippingGroup[] = []
  const ids = new Set<string>()
  for (const group of raw) {
    if (!group.id || ids.has(group.id)) return unavailableShipping('invalid-rates', currency)
    ids.add(group.id)
    const options: ShippingGroup['options'] = []
    for (const option of group.deliveryOptions!) {
      // Pickup and local delivery are different fulfilment choices. Only an
      // explicitly identified shipping option belongs in this address estimate.
      if (option.deliveryMethodType !== 'SHIPPING') continue
      if (option.estimatedCost?.currencyCode !== currency) return unavailableShipping('currency', currency)
      const text = String(option.estimatedCost.amount ?? '')
      const cents = Math.round(Number(text) * 100)
      if (
        !/^\d+(?:\.\d{1,2})?$/.test(text)
        || !Number.isSafeInteger(cents)
        || !option.handle
        || options.some(item => item.handle === option.handle)
      ) {
        return unavailableShipping('invalid-rates', currency)
      }
      options.push({ handle: option.handle, title: option.title || '', amountCents: cents })
    }
    if (!options.length) return unavailableShipping('no-options', currency)
    const rawSelected = typeof group.selectedDeliveryOption?.handle === 'string'
      ? group.selectedDeliveryOption.handle.trim()
      : ''
    const selectedHandle = rawSelected && options.some(option => option.handle === rawSelected)
      ? rawSelected
      : undefined
    groups.push({
      id: group.id,
      ...(selectedHandle ? { selectedHandle } : {}),
      options,
    })
  }

  const allSelected = groups.every(group => Boolean(group.selectedHandle))
  const amountCents = groups.reduce((sum, group) => {
    if (allSelected && group.selectedHandle) {
      const selected = group.options.find(option => option.handle === group.selectedHandle)
      if (selected) return sum + selected.amountCents
    }
    return sum + Math.min(...group.options.map(option => option.amountCents))
  }, 0)

  if (!Number.isSafeInteger(amountCents)) return unavailableShipping('invalid-rates', currency)

  return {
    status: 'ready',
    source: 'shopify',
    amountCents,
    currency,
    isFrom: !allSelected && groups.some(group => group.options.length > 1),
    groups,
    quotedAt: new Date().toISOString(),
  }
}
