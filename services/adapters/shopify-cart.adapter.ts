import type { Cart, CartItem } from '~~/types/cart'

interface ShopifyMoney {
  amount?: string | number | null
  currencyCode?: string | null
}

interface ShopifySelectedOption {
  name?: string | null
  value?: string | null
}

interface ShopifyCartMerchandise {
  id?: string | null
  title?: string | null
  sku?: string | null
  price?: ShopifyMoney | null
  compareAtPrice?: ShopifyMoney | null
  selectedOptions?: ShopifySelectedOption[] | null
  image?: { url?: string | null } | null
  product?: {
    id?: string | null
    handle?: string | null
    title?: string | null
    featuredImage?: { url?: string | null } | null
  } | null
}

interface ShopifyCartLine {
  id?: string | null
  quantity?: number | null
  cost?: { totalAmount?: ShopifyMoney | null } | null
  merchandise?: ShopifyCartMerchandise | null
}

export interface ShopifyCartPayload {
  id?: string | null
  checkoutUrl?: string | null
  totalQuantity?: number | null
  cost?: {
    subtotalAmount?: ShopifyMoney | null
    totalAmount?: ShopifyMoney | null
    totalTaxAmount?: ShopifyMoney | null
  } | null
  lines?: {
    nodes?: Array<ShopifyCartLine | null> | null
  } | null
}

function amount(value?: ShopifyMoney | null): number {
  const parsed = Number(value?.amount ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function optionValue(options: ShopifySelectedOption[] | null | undefined, name: string): string {
  return String(options?.find(option => String(option?.name ?? '').trim().toLowerCase() === name)?.value ?? '')
}

function mapLine(line: ShopifyCartLine | null | undefined): CartItem | null {
  const merchandise = line?.merchandise
  if (!merchandise?.id) return null
  const options = merchandise.selectedOptions ?? []
  const color = optionValue(options, 'color') || optionValue(options, 'colour')
  const size = optionValue(options, 'size')
  const price = amount(merchandise.price)
  const compareAt = amount(merchandise.compareAtPrice)
  const image = String(merchandise.image?.url ?? merchandise.product?.featuredImage?.url ?? '')
  return {
    id: String(line?.id ?? merchandise.id),
    productId: String(merchandise.product?.id ?? ''),
    skuId: String(merchandise.id),
    title: String(merchandise.product?.title ?? merchandise.title ?? ''),
    quantity: Math.max(1, Math.trunc(Number(line?.quantity ?? 1))),
    price,
    image,
    variant: String(merchandise.title ?? ''),
    ...(color ? { color } : {}),
    ...(size ? { size } : {}),
    currency: String(merchandise.price?.currencyCode ?? 'USD'),
    ...(compareAt > price ? { originalPrice: compareAt } : {}),
  }
}

export function mapShopifyCart(raw?: ShopifyCartPayload | null): Cart {
  const lines = (raw?.lines?.nodes ?? []).map(mapLine).filter((item): item is CartItem => Boolean(item))
  const subtotal = amount(raw?.cost?.subtotalAmount)
  const total = amount(raw?.cost?.totalAmount)
  const currency = String(raw?.cost?.subtotalAmount?.currencyCode ?? lines[0]?.currency ?? 'USD')
  return {
    id: raw?.id ? String(raw.id) : undefined,
    checkoutUrl: raw?.checkoutUrl ? String(raw.checkoutUrl) : undefined,
    items: lines,
    currency,
    subtotal,
    total,
    ...(raw?.cost?.totalTaxAmount ? { taxTotal: amount(raw.cost.totalTaxAmount) } : {}),
  }
}
