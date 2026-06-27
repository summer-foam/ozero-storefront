/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  BestSeller,
  ColorSwatch,
  ProductCard,
  ProductColor,
  ProductDetail,
  ProductFeature,
  ProductSize,
  ProductSpecGroup,
  ProductVariant,
} from '~~/types/product'

export interface RawSku {
  isDefault?: boolean
  name?: string
  sellingPrice?: number
  originalPrice?: number
  discountPercentage?: number
  discountAmount?: number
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

// A list/strikethrough price is only meaningful when it sits above the live
// selling price; backend may send 0 or the same value when there's no discount.
function normalizeOriginalPrice(original?: number, price?: number): number | undefined {
  const o = Number(original ?? 0)
  const p = Number(price ?? 0)
  if (!Number.isFinite(o) || o <= 0 || o <= p) return undefined
  return o
}

export function mapProductCard(raw?: RawProduct): ProductCard {
  const sku = defaultSku(raw)
  const image = String(raw?.coverImage ?? raw?.image ?? sku?.coverImage ?? '')
  // First SKU image that differs from the primary, used for the hover swap.
  const hoverImage = (raw?.productSKUInfos ?? [])
    .map(s => s?.coverImage)
    .find((img): img is string => typeof img === 'string' && img.length > 0 && img !== image)
  const price = Number(raw?.sellingPrice ?? sku?.sellingPrice ?? raw?.price ?? 0)
  return {
    id: String(raw?.id ?? ''),
    slug: String(raw?.keyName ?? raw?.slug ?? raw?.id ?? ''),
    title: String(raw?.productName ?? raw?.title ?? ''),
    image,
    hoverImage,
    price,
    originalPrice: normalizeOriginalPrice(sku?.originalPrice, price),
    currency: String(raw?.currencyName ?? sku?.currencyName ?? 'USD')
  }
}

export function mapProductDetail(raw: any): ProductDetail {
  // TODO(backend): 确认后端实际字段名,这里按 raw?.x ?? 别名 兜底
  const colors: ProductColor[] = (raw?.colorOptions ?? raw?.colors ?? []).map((c: any) => ({
    id: String(c?.id ?? ''),
    name: String(c?.name ?? ''),
    swatch: c?.swatchColor ?? c?.swatch ?? undefined,
    image: c?.image ?? undefined,
  }))

  const sizes: ProductSize[] = (raw?.sizeOptions ?? raw?.sizes ?? []).map((s: any) => ({
    id: String(s?.id ?? ''),
    label: String(s?.label ?? ''),
  }))

  const variants: ProductVariant[] = (raw?.skuList ?? raw?.variants ?? []).map((v: any) => {
    const price = Number(v?.price ?? v?.sellingPrice ?? raw?.sellingPrice ?? raw?.price ?? 0)
    const discountPercentage = v?.discountPercentage != null ? Number(v.discountPercentage) : undefined
    const discountAmount = v?.discountAmount != null ? Number(v.discountAmount) : undefined
    return {
      skuId: String(v?.skuId ?? v?.id ?? ''),
      colorId: String(v?.colorId ?? ''),
      sizeId: String(v?.sizeId ?? ''),
      price,
      // Undefined unless the backend sends a list price genuinely above the live price.
      originalPrice: normalizeOriginalPrice(v?.originalPrice, price),
      discountPercentage: Number.isFinite(discountPercentage as number) ? discountPercentage : undefined,
      discountAmount: Number.isFinite(discountAmount as number) ? discountAmount : undefined,
      available: v?.available ?? Number(v?.stock ?? 0) > 0,
    }
  })

  const features: ProductFeature[] = (raw?.featureList ?? raw?.features ?? []).map((f: any) => ({
    icon: String(f?.icon ?? ''),
    title: String(f?.title ?? ''),
    description: String(f?.desc ?? f?.description ?? ''),
  }))

  const specGroups: ProductSpecGroup[] = (raw?.specGroups ?? []).map((g: any) => ({
    title: String(g?.title ?? ''),
    items: (g?.specs ?? g?.items ?? []).map((i: any) => ({
      label: String(i?.label ?? ''),
      value: String(i?.value ?? ''),
    })),
  }))

  const rating = raw?.rating
    ? { average: Number(raw.rating.average ?? 0), count: Number(raw.rating.count ?? 0) }
    : undefined

  const images: string[] = (raw?.galleryImages ?? raw?.images
    ?? (raw?.coverImage ? [raw.coverImage] : [])).map((u: any) => String(u ?? ''))

  return {
    ...mapProductCard(raw),
    description: String(raw?.description ?? raw?.detailInfo ?? ''),
    subtitle: String(raw?.subTitle ?? raw?.subtitle ?? ''),
    images,
    colors,
    sizes,
    variants,
    features,
    specGroups,
    rating,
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
