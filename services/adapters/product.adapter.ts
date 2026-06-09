/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  ProductCard,
  ProductColor,
  ProductDetail,
  ProductFeature,
  ProductSize,
  ProductSpecGroup,
  ProductVariant,
} from '~~/types/product'

export function mapProductCard(raw: any): ProductCard {
  return {
    id: String(raw?.id ?? ''),
    slug: String(raw?.keyName ?? raw?.slug ?? raw?.id ?? ''),
    title: String(raw?.productName ?? raw?.title ?? ''),
    image: String(raw?.coverImage ?? raw?.image ?? ''),
    price: Number(raw?.sellingPrice ?? raw?.price ?? 0),
    currency: String(raw?.currencyName ?? 'USD')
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

  const variants: ProductVariant[] = (raw?.skuList ?? raw?.variants ?? []).map((v: any) => ({
    skuId: String(v?.skuId ?? v?.id ?? ''),
    colorId: String(v?.colorId ?? ''),
    sizeId: String(v?.sizeId ?? ''),
    price: Number(v?.price ?? raw?.sellingPrice ?? raw?.price ?? 0),
    available: v?.available ?? Number(v?.stock ?? 0) > 0,
  }))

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
