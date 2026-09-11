import type { CartItem } from '~~/types/cart'
import type { AnalyticsEvent, AnalyticsItem, EcommercePayload } from '~~/types/analytics'

export interface CartMutationIntent {
  type: 'add' | 'quantity' | 'remove' | 'replace'
  variantIds: string[]
}

type CartMutationEvent = AnalyticsEvent & {
  name: 'add_to_cart' | 'remove_from_cart'
  payload: EcommercePayload & Record<string, unknown>
}

function singleCurrency(items: readonly CartItem[]): string | null {
  const currencies = new Set(items.map(item => item.currency))
  const currency = currencies.values().next().value
  return currencies.size === 1 && currency && /^[A-Z]{3}$/.test(currency) ? currency : null
}

/** Aggregate quantities and discounted merchandise value, never opaque cart/line IDs. */
function aggregate(items: readonly CartItem[]): Map<string, AnalyticsItem> | null {
  const result = new Map<string, AnalyticsItem>()
  for (const item of items) {
    if (!item.skuId || !item.productId || !Number.isInteger(item.quantity) || item.quantity <= 0) return null
    const price = item.lineTotal != null ? item.lineTotal / item.quantity : item.price
    if (!Number.isFinite(price) || price < 0) return null
    const previous = result.get(item.skuId)
    if (previous) {
      if (previous.productId !== item.productId) return null
      const quantity = previous.quantity + item.quantity
      previous.price = (previous.price * previous.quantity + price * item.quantity) / quantity
      previous.quantity = quantity
    } else {
      result.set(item.skuId, {
        productId: item.productId, variantId: item.skuId, name: item.title,
        price, quantity: item.quantity, ...(item.variant ? { variant: item.variant } : {}),
      })
    }
  }
  return result
}

export function buildCartAnalyticsPayload(items: readonly CartItem[]): EcommercePayload | null {
  const currency = singleCurrency(items)
  const aggregated = aggregate(items)
  if (!currency || !aggregated?.size) return null
  return { currency, items: [...aggregated.values()] }
}

export function buildCartMutationEvents(input: {
  before: readonly CartItem[]
  after: readonly CartItem[]
  intent: CartMutationIntent
}): CartMutationEvent[] {
  const currency = singleCurrency([...input.before, ...input.after])
  const before = aggregate(input.before)
  const after = aggregate(input.after)
  if (!currency || !before || !after) return []
  const removed: AnalyticsItem[] = []
  const added: AnalyticsItem[] = []
  for (const variantId of new Set(input.intent.variantIds)) {
    const previous = before.get(variantId)
    const current = after.get(variantId)
    const delta = (current?.quantity ?? 0) - (previous?.quantity ?? 0)
    if (delta < 0 && previous) removed.push({ ...previous, quantity: -delta })
    if (delta > 0 && current) added.push({ ...current, quantity: delta })
  }
  return [
    ...(removed.length ? [{ name: 'remove_from_cart' as const, payload: { currency, items: removed } }] : []),
    ...(added.length ? [{ name: 'add_to_cart' as const, payload: { currency, items: added } }] : []),
  ]
}
