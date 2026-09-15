import type { ShippingEstimate, ShippingGroup } from '~~/types/shipping'

export interface ShopifyShippingGroup {
  id?: string | null
  deliveryOptions?: Array<{ handle?: string | null; title?: string | null; deliveryMethodType?: string | null; estimatedCost?: { amount?: string | number | null; currencyCode?: string | null } | null }> | null
}

export function unavailableShipping(reason: ShippingEstimate['reason'] = 'request-failed'): ShippingEstimate {
  return { status: 'unavailable', source: 'shopify', amountCents: null, currency: 'USD', isFrom: false, groups: [], reason }
}

export function mapShopifyShipping(raw: ShopifyShippingGroup[]): ShippingEstimate {
  if (!raw.length || raw.some(group => !group.deliveryOptions?.length)) return unavailableShipping('no-options')
  const groups: ShippingGroup[] = []
  const ids = new Set<string>()
  for (const group of raw) {
    if (!group.id || ids.has(group.id)) return unavailableShipping('invalid-rates')
    ids.add(group.id)
    const options: ShippingGroup['options'] = []
    for (const option of group.deliveryOptions!) {
      // Pickup and local delivery are different fulfilment choices. Only an
      // explicitly identified shipping option belongs in this address estimate.
      if (option.deliveryMethodType !== 'SHIPPING') continue
      if (option.estimatedCost?.currencyCode !== 'USD') return unavailableShipping('currency')
      const text = String(option.estimatedCost.amount ?? '')
      const cents = Math.round(Number(text) * 100)
      if (!/^\d+(?:\.\d{1,2})?$/.test(text) || !Number.isSafeInteger(cents) || !option.handle || options.some(item => item.handle === option.handle)) return unavailableShipping('invalid-rates')
      options.push({ handle: option.handle, title: option.title || '', amountCents: cents })
    }
    if (!options.length) return unavailableShipping('no-options')
    groups.push({ id: group.id, options })
  }
  const amountCents = groups.reduce((sum, group) => sum + Math.min(...group.options.map(option => option.amountCents)), 0)
  if (!Number.isSafeInteger(amountCents)) return unavailableShipping('invalid-rates')
  return { status: 'ready', source: 'shopify', amountCents, currency: 'USD', isFrom: groups.some(group => group.options.length > 1), groups, quotedAt: new Date().toISOString() }
}
