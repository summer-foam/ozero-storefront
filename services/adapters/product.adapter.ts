import type { ProductCard, ProductDetail, BestSeller, ColorSwatch } from '~~/types/product'

export interface RawSku {
  isDefault?: boolean
  name?: string
  sellingPrice?: number
  currencyName?: string
  currencySign?: string
  coverImage?: string | null
}

export interface RawProduct {
  id?: number | string
  keyName?: string
  slug?: string
  productName?: string
  title?: string
  coverImage?: string | null
  image?: string
  labels?: string | null
  sellingPrice?: number
  price?: number
  currencyName?: string
  description?: string
  detailInfo?: string | null
  defaultSKU?: RawSku | null
  productSKUInfos?: RawSku[] | null
}

// Home/category product lists carry price + image on the default SKU rather than
// the product root, so resolve it once and fall back through the SKU list.
function defaultSku(raw?: RawProduct): RawSku | undefined {
  if (!raw) return undefined
  return raw.defaultSKU
    ?? raw.productSKUInfos?.find(s => s.isDefault)
    ?? raw.productSKUInfos?.[0]
    ?? undefined
}

export function mapProductCard(raw?: RawProduct): ProductCard {
  const sku = defaultSku(raw)
  const image = String(raw?.coverImage ?? raw?.image ?? sku?.coverImage ?? '')
  // First SKU image that differs from the primary, used for the hover swap.
  const hoverImage = (raw?.productSKUInfos ?? [])
    .map(s => s?.coverImage)
    .find((img): img is string => typeof img === 'string' && img.length > 0 && img !== image)
  return {
    id: String(raw?.id ?? ''),
    slug: String(raw?.keyName ?? raw?.slug ?? raw?.id ?? ''),
    title: String(raw?.productName ?? raw?.title ?? ''),
    image,
    hoverImage,
    price: Number(raw?.sellingPrice ?? sku?.sellingPrice ?? raw?.price ?? 0),
    currency: String(raw?.currencyName ?? sku?.currencyName ?? 'USD')
  }
}

export function mapProductDetail(raw?: RawProduct): ProductDetail {
  return {
    ...mapProductCard(raw),
    description: String(raw?.description ?? raw?.detailInfo ?? '')
  }
}

// Backend SKUs carry no swatch colour, so map common colour names to hex here.
// TODO: source the swatch colour from a backend field if/when one exists.
const COLOR_HEX: Record<string, string> = {
  black: '#1a1a1a',
  charcoal: '#374151',
  grey: '#6b7280',
  gray: '#6b7280',
  stone: '#d6d3d1',
  sand: '#d2b48c',
  tan: '#c4a484',
  cream: '#efe9dd',
  navy: '#1e3a5f',
  olive: '#5b6236',
  forest: '#274029',
  rust: '#9a3b1b'
}
const FALLBACK_HEX = '#9ca3af'

// SKU names are "Colour / Size" (e.g. "Black / M"); take the colour segment.
function skuColorName(skuName?: string): string {
  return String(skuName ?? '').split('/')[0]?.trim() ?? ''
}

// Best-seller cards add colour swatches (one per distinct SKU colour, whose
// image swaps the card on hover) and a merchandising badge from `labels`.
export function mapBestSeller(raw?: RawProduct): BestSeller {
  const seen = new Set<string>()
  const colors: ColorSwatch[] = []
  for (const sku of raw?.productSKUInfos ?? []) {
    const name = skuColorName(sku?.name)
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    colors.push({ name, hex: COLOR_HEX[key] ?? FALLBACK_HEX, image: sku?.coverImage ?? undefined })
  }
  return {
    ...mapProductCard(raw),
    colors: colors.length ? colors : undefined,
    badge: raw?.labels ? String(raw.labels) : undefined
  }
}
