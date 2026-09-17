import type { Cart, CartItem, CartReconChange, CartReconResult } from '~~/types/cart'
import { DEFAULT_CURRENCY } from '~~/utils/currency.config'
import { normalizeCurrencyCode } from '~~/utils/price'

function finiteNumber(value: unknown, fallback = 0): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function optionalPositiveNumber(value: unknown): number | undefined {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : undefined
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

export function mapCartItem(value: unknown): CartItem {
  const raw = record(value)
  const price = finiteNumber(raw.price ?? raw.sellingPrice)
  const originalPrice = finiteNumber(raw.originalPrice)
  const maxQuantity = optionalPositiveNumber(raw.stockQuantity)

  return {
    id: String(raw?.id ?? raw?.skuId ?? ''),
    productId: String(raw?.productId ?? ''),
    skuId: String(raw?.skuId ?? ''),
    title: String(raw?.productName ?? raw?.title ?? ''),
    quantity: finiteNumber(raw?.quantity),
    price,
    image: String(raw?.coverImage ?? raw?.image ?? ''),
    // TODO(phase2): The backend cart list only returns merged skuName, with no
    // separate color/size fields. Map color/size here once SKU specs are added.
    variant: String(raw?.skuName ?? ''),
    currency: normalizeCurrencyCode(String(raw.currencyName ?? DEFAULT_CURRENCY)),
    ...(originalPrice > price ? { originalPrice } : {}),
    ...(maxQuantity != null ? { maxQuantity } : {}),
  }
}

export function mapCart(value: unknown): Cart {
  const raw = record(value)
  const items = Array.isArray(raw.items) ? (raw.items as unknown[]).map(mapCartItem) : []

  return {
    items
  }
}

function mapReconChange(value: unknown): CartReconChange | null {
  const raw = record(value)
  const type = raw?.type
  if (type !== 'price' && type !== 'stock' && type !== 'removed') return null

  const change: CartReconChange = {
    skuId: String(raw?.skuId ?? ''),
    type,
    message: String(raw?.message ?? ''),
  }

  if (type === 'price') change.newPrice = finiteNumber(raw?.newPrice)
  if (type === 'stock') change.newStock = finiteNumber(raw?.newStock)

  return change
}

export function mapCartRecon(value: unknown): CartReconResult {
  const raw = record(value)
  const changes = Array.isArray(raw.changes)
    ? (raw.changes as unknown[]).map(mapReconChange).filter((change: CartReconChange | null): change is CartReconChange => change !== null)
    : []

  return {
    changes,
    ok: changes.length === 0,
  }
}
