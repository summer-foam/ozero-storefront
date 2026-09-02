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
  id?: number | string
  skuId?: number | string
  isDefault?: boolean
  name?: string
  price?: number
  sellingPrice?: number
  originalPrice?: number
  discountPercentage?: number
  discountAmount?: number
  stock?: number
  stockQuantity?: number
  available?: boolean
  currencyName?: string
  currencySign?: string
  coverImage?: string | null
}

interface RawSkuSpecValue {
  id?: number | string
  name?: string
  value?: string
  sort?: number
}

interface RawSkuSpec {
  name?: string
  specValues?: RawSkuSpecValue[]
}

export interface RawProduct {
  id?: number | string
  keyName?: string
  slug?: string
  productName?: string
  title?: string
  categoryKeyName?: string
  categoryName?: string
  coverImage?: string | null
  image?: string
  labels?: string | null
  sellingPrice?: number
  price?: number
  currencyName?: string
  description?: string
  detailInfo?: string | null
  sort?: number
  sales?: string | number | null
  createDate?: string
  defaultSKU?: RawSku | null
  productSKUInfos?: RawSku[] | null
  productSKUSpecValues?: Array<{ skuId?: number | string; specValueIds?: Record<string, number | string> }> | null
  productSKUSpecs?: RawSkuSpec[] | null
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

function normalizeOptionalNumber(value: unknown): number | undefined {
  if (value == null) return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

function hasAvailabilitySignal(sku?: RawSku | null): boolean {
  return sku?.available != null || sku?.stock != null || sku?.stockQuantity != null
}

function isSkuAvailable(sku?: RawSku | null): boolean {
  if (!sku) return true
  if (sku.available != null) return Boolean(sku.available)
  const stock = sku.stock ?? sku.stockQuantity
  if (stock != null) return Number(stock) > 0
  return true
}

function isProductAvailable(raw?: RawProduct): boolean {
  if (!raw) return true
  const skus = [
    raw.defaultSKU,
    ...(raw.productSKUInfos ?? []),
  ].filter((sku): sku is RawSku => !!sku)
  if (!skus.length) return true
  if (!skus.some(hasAvailabilitySignal)) return true
  return skus.some(isSkuAvailable)
}

function isColorSpecName(name: unknown): boolean {
  const n = String(name ?? '').trim().toLowerCase()
  return n === 'color' || n === 'colour' || n === '颜色' || n === '顏色'
}

function isSizeSpecName(name: unknown): boolean {
  const n = String(name ?? '').trim().toLowerCase()
  return n === 'size' || n === '尺寸' || n === '尺码' || n === '尺碼'
}

function specValueIdForRole(
  ids: Record<string, unknown> | undefined,
  spec: RawSkuSpec | undefined,
  isRole: (name: unknown) => boolean,
): string {
  if (!ids) return ''
  const specName = spec?.name
  if (specName && ids[specName] != null) return String(ids[specName])
  const byKey = Object.entries(ids).find(([key]) => isRole(key))
  if (byKey) return String(byKey[1])
  const allowed = new Set((spec?.specValues ?? []).map(v => String(v?.id ?? '')))
  return Object.values(ids).map(String).find(id => allowed.has(id)) ?? ''
}

function swatchFromSpecValue(value?: string): string | undefined {
  const v = String(value ?? '').trim()
  return /^(#|rgb\(|rgba\(|hsl\(|hsla\()/i.test(v) ? v : undefined
}

function normalizeProductCategory(raw: any): ProductDetail['category'] {
  const title = String(raw?.categoryName ?? raw?.category?.name ?? raw?.category?.title ?? '').trim()
  const slug = String(raw?.categoryKeyName ?? raw?.category?.keyName ?? raw?.category?.slug ?? '').trim()
  if (!title || !slug) return undefined
  return { title, slug }
}

function normalizeProductRating(raw: any): ProductDetail['rating'] {
  const source = raw?.rating ?? raw?.review
  if (!source) return undefined

  const average = Number(source.average ?? source.avgStarsNum ?? source.avgRatings ?? 0)
  const count = Number(source.count ?? source.reviewCount ?? 0)
  if (!Number.isFinite(average) || average <= 0 || !Number.isFinite(count) || count <= 0) {
    return undefined
  }

  return { average, count }
}

export function mapProductCard(raw?: RawProduct): ProductCard {
  const sku = defaultSku(raw)
  const image = String(raw?.coverImage ?? raw?.image ?? sku?.coverImage ?? '')
  // First SKU image that differs from the primary, used for the hover swap.
  const hoverImage = (raw?.productSKUInfos ?? [])
    .map(s => s?.coverImage)
    .find((img): img is string => typeof img === 'string' && img.length > 0 && img !== image)
  const price = Number(raw?.sellingPrice ?? sku?.sellingPrice ?? raw?.price ?? 0)
  const cardSkus = (raw?.productSKUInfos?.length
    ? raw.productSKUInfos
    : raw?.defaultSKU ? [raw.defaultSKU] : [])
    .filter(item => String(item?.skuId ?? item?.id ?? ''))
  const quickAddSku = cardSkus.length === 1 && isSkuAvailable(cardSkus[0]) ? cardSkus[0] : undefined
  const quickAddId = String(quickAddSku?.skuId ?? quickAddSku?.id ?? '')
  const maxQuantity = normalizeOptionalNumber(quickAddSku?.stock ?? quickAddSku?.stockQuantity)
  return {
    id: String(raw?.id ?? ''),
    slug: String(raw?.keyName ?? raw?.slug ?? raw?.id ?? ''),
    title: String(raw?.productName ?? raw?.title ?? ''),
    image,
    hoverImage,
    price,
    originalPrice: normalizeOriginalPrice(sku?.originalPrice, price),
    currency: String(raw?.currencyName ?? sku?.currencyName ?? 'USD'),
    available: isProductAvailable(raw),
    ...(quickAddId
      ? {
          quickAdd: {
            skuId: quickAddId,
            variant: String(quickAddSku?.name ?? ''),
            ...(maxQuantity != null ? { maxQuantity } : {}),
          },
        }
      : {}),
  }
}

export function mapProductDetail(raw: any): ProductDetail {
  // TODO(backend): 确认后端实际字段名,这里按 raw?.x ?? 别名 兜底
  const skuSpecValues = new Map<string, Record<string, unknown>>(
    (raw?.productSKUSpecValues ?? []).map((item: any) => [String(item?.skuId ?? ''), item?.specValueIds ?? {}]),
  )
  const productSkuSpecs = raw?.productSKUSpecs ?? []
  const colorSpec = productSkuSpecs.find((spec: any) => isColorSpecName(spec?.name))
  const sizeSpec = productSkuSpecs.find((spec: any) => isSizeSpecName(spec?.name))

  const rawColors = raw?.colorOptions ?? raw?.colors
  const colors: ProductColor[] = (rawColors?.length ? rawColors : colorSpec?.specValues ?? []).map((c: any) => ({
    id: String(c?.id ?? ''),
    name: String(c?.name ?? c?.value ?? ''),
    swatch: c?.swatchColor ?? c?.swatch ?? swatchFromSpecValue(c?.value),
    image: c?.image ?? undefined,
  }))

  const rawSizes = raw?.sizeOptions ?? raw?.sizes
  const sizes: ProductSize[] = (rawSizes?.length ? rawSizes : sizeSpec?.specValues ?? []).map((s: any) => ({
    id: String(s?.id ?? ''),
    label: String(s?.label ?? s?.name ?? s?.value ?? ''),
  }))

  const rawVariants = raw?.skuList ?? raw?.variants
  const variants: ProductVariant[] = (rawVariants?.length ? rawVariants : raw?.productSKUInfos ?? []).map((v: any) => {
    const skuId = String(v?.skuId ?? v?.id ?? '')
    const ids = skuSpecValues.get(skuId)
    const price = Number(v?.price ?? v?.sellingPrice ?? raw?.sellingPrice ?? raw?.price ?? 0)
    const discountPercentage = normalizeOptionalNumber(v?.discountPercentage)
    const discountAmount = normalizeOptionalNumber(v?.discountAmount)
    const maxQuantity = normalizeOptionalNumber(v?.stock ?? v?.stockQuantity)
    return {
      skuId,
      colorId: String(v?.colorId ?? specValueIdForRole(ids, colorSpec, isColorSpecName)),
      sizeId: String(v?.sizeId ?? specValueIdForRole(ids, sizeSpec, isSizeSpecName)),
      price,
      // Undefined unless the backend sends a list price genuinely above the live price.
      ...(normalizeOriginalPrice(v?.originalPrice, price) != null
        ? { originalPrice: normalizeOriginalPrice(v?.originalPrice, price) }
        : {}),
      ...(discountPercentage != null ? { discountPercentage } : {}),
      ...(discountAmount != null ? { discountAmount } : {}),
      ...(maxQuantity != null ? { maxQuantity } : {}),
      available: v?.available ?? Number(v?.stock ?? v?.stockQuantity ?? 0) > 0,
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

  const rating = normalizeProductRating(raw)

  const images: string[] = (raw?.galleryImages ?? raw?.images
    ?? (raw?.coverImage ? [raw.coverImage] : [])).map((u: any) => String(u ?? ''))

  return {
    ...mapProductCard(raw),
    category: normalizeProductCategory(raw),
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
