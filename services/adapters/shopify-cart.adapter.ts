import type { Cart, CartDiscount, CartItem } from '~~/types/cart'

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
  cost?: {
    amountPerQuantity?: ShopifyMoney | null
    compareAtAmountPerQuantity?: ShopifyMoney | null
    subtotalAmount?: ShopifyMoney | null
    totalAmount?: ShopifyMoney | null
  } | null
  merchandise?: ShopifyCartMerchandise | null
}

export interface ShopifyCartPayload {
  buyerIdentity?: { countryCode?: string | null } | null
  id?: string | null
  checkoutUrl?: string | null
  totalQuantity?: number | null
  discountCodes?: Array<{ code?: string | null; applicable?: boolean | null }> | null
  discountApplications?: Array<{
    __typename?: string
    code?: string | null
    title?: string | null
    targetType?: string | null
    totalAllocatedAmount?: ShopifyMoney | null
  }> | null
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

function optionalAmount(value?: ShopifyMoney | null): number | undefined {
  if (value?.amount == null || value.amount === '') return undefined
  const parsed = Number(value.amount)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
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
  const priceMoney = line?.cost?.amountPerQuantity ?? merchandise.price
  const price = amount(priceMoney)
  const compareAt = amount(line?.cost ? line.cost.compareAtAmountPerQuantity : merchandise.compareAtPrice)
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
    currency: String(priceMoney?.currencyCode ?? 'USD'),
    ...(optionalAmount(line?.cost?.subtotalAmount) != null ? { lineSubtotal: optionalAmount(line?.cost?.subtotalAmount) } : {}),
    ...(optionalAmount(line?.cost?.totalAmount) != null ? { lineTotal: optionalAmount(line?.cost?.totalAmount) } : {}),
    ...(compareAt > price ? { originalPrice: compareAt } : {}),
  }
}

export function mapShopifyCart(raw?: ShopifyCartPayload | null): Cart {
  const lines = (raw?.lines?.nodes ?? []).map(mapLine).filter((item): item is CartItem => Boolean(item))
  const subtotal = optionalAmount(raw?.cost?.subtotalAmount)
  const total = optionalAmount(raw?.cost?.totalAmount)
  const currency = String(raw?.cost?.subtotalAmount?.currencyCode ?? lines[0]?.currency ?? 'USD')
  const discounts: CartDiscount[] = (raw?.discountApplications ?? []).flatMap((application) => {
    const allocated = optionalAmount(application.totalAllocatedAmount)
    if (allocated == null || !['LINE_ITEM', 'SHIPPING_LINE'].includes(application.targetType ?? '')) return []
    return [{
      source: application.__typename === 'CartCodeDiscountApplication' ? 'code'
        : application.__typename === 'CartAutomaticDiscountApplication' ? 'automatic' : 'custom',
      target: application.targetType === 'SHIPPING_LINE' ? 'shipping' : 'items',
      amount: allocated,
      ...(application.code ? { code: application.code } : {}),
      ...(application.title ? { title: application.title } : {}),
    }]
  })
  return {
    buyerCountryCode: raw?.buyerIdentity?.countryCode || undefined,
    // Required totals missing a currency retain an empty marker, so checkout
    // cannot mistake an adapter display fallback for Shopify USD evidence.
    costCurrencyCodes: [...new Set([
      raw?.cost?.subtotalAmount?.currencyCode ?? '',
      raw?.cost?.totalAmount?.currencyCode ?? '',
      ...(raw?.cost?.totalTaxAmount ? [raw.cost.totalTaxAmount.currencyCode ?? ''] : []),
      ...(raw?.discountApplications ?? []).map(entry => entry.totalAllocatedAmount?.currencyCode ?? ''),
      ...(raw?.lines?.nodes ?? []).flatMap(line => [
        line?.cost?.amountPerQuantity?.currencyCode ?? '',
        line?.cost?.subtotalAmount?.currencyCode ?? '',
        line?.cost?.totalAmount?.currencyCode ?? '',
        ...(line?.cost?.compareAtAmountPerQuantity ? [line.cost.compareAtAmountPerQuantity.currencyCode ?? ''] : []),
      ]),
    ])],
    id: raw?.id ? String(raw.id) : undefined,
    checkoutUrl: raw?.checkoutUrl ? String(raw.checkoutUrl) : undefined,
    items: lines,
    currency,
    subtotal,
    total,
    itemsSubtotal: lines.reduce((sum, line) => sum + (line.lineSubtotal ?? line.price * line.quantity), 0),
    discountCodes: (raw?.discountCodes ?? []).filter(entry => entry.code).map(entry => ({ code: String(entry.code), applicable: entry.applicable === true })),
    discounts,
    discountTotal: discounts.filter(discount => discount.target === 'items').reduce((sum, discount) => sum + discount.amount, 0),
    shippingDiscountTotal: discounts.filter(discount => discount.target === 'shipping').reduce((sum, discount) => sum + discount.amount, 0),
    ...(raw?.cost?.totalTaxAmount ? { taxTotal: amount(raw.cost.totalTaxAmount) } : {}),
  }
}
