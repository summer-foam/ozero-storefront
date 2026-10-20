import sanitizeHtml from 'sanitize-html'
import { productColorSwatch } from './product-color'
import type {
  ProductCard,
  ProductColor,
  ProductDetail,
  ProductSize,
  ProductVariant,
  ProductDetailImage,
} from '~~/types/product'
import { mapShopifyDescriptionImages, mapShopifyProductDescription, mapShopifyProductVideos, type ShopifyProductMedia } from '~~/services/adapters/shopify-product-content.adapter'

interface ShopifyMoney {
  amount?: string | number | null
  currencyCode?: string | null
}

interface ShopifyImage {
  url?: string | null
  altText?: string | null
  width?: number | null
  height?: number | null
}

interface ShopifySelectedOption {
  name?: string | null
  value?: string | null
}

export interface ShopifyProductVariant {
  id?: string | null
  title?: string | null
  sku?: string | null
  availableForSale?: boolean | null
  price?: ShopifyMoney | null
  compareAtPrice?: ShopifyMoney | null
  selectedOptions?: ShopifySelectedOption[] | null
  image?: ShopifyImage | null
}

export interface ShopifyProduct {
  id?: string | null
  handle?: string | null
  title?: string | null
  description?: string | null
  descriptionHtml?: string | null
  availableForSale?: boolean | null
  featuredImage?: ShopifyImage | null
  images?: { nodes?: ShopifyImage[] | null } | null
  detailImages?: { references?: { nodes?: Array<{ image?: ShopifyImage | null }> | null } | null } | null
  excludedGalleryImages?: { references?: { nodes?: Array<{ image?: ShopifyImage | null }> | null } | null } | null
  priceRange?: { minVariantPrice?: ShopifyMoney | null } | null
  compareAtPriceRange?: { minVariantPrice?: ShopifyMoney | null } | null
  options?: Array<{
    name?: string | null
    values?: string[] | null
    optionValues?: Array<{ name?: string | null; swatch?: { color?: string | null } | null }> | null
  }> | null
  variants?: { nodes?: ShopifyProductVariant[] | null; pageInfo?: { hasNextPage: boolean; endCursor?: string | null } } | null
  seo?: { description?: string | null } | null
  media?: { nodes?: Array<ShopifyProductMedia | null> | null } | null
}

function moneyAmount(money?: ShopifyMoney | null): number {
  const amount = Number(money?.amount ?? 0)
  return Number.isFinite(amount) ? amount : 0
}

function moneyCurrency(money?: ShopifyMoney | null): string {
  return String(money?.currencyCode ?? 'USD')
}

function originalPrice(value: number, price: number): number | undefined {
  return value > price ? value : undefined
}

function variantsOf(product?: ShopifyProduct | null): ShopifyProductVariant[] {
  return product?.variants?.nodes ?? []
}

function productPrice(product?: ShopifyProduct | null): ShopifyMoney | undefined {
  return product?.priceRange?.minVariantPrice ?? variantsOf(product)[0]?.price ?? undefined
}

function productCompareAtPrice(product?: ShopifyProduct | null): ShopifyMoney | undefined {
  return product?.compareAtPriceRange?.minVariantPrice
    ?? variantsOf(product)[0]?.compareAtPrice
    ?? undefined
}

function imageUrl(image?: ShopifyImage | null): string {
  return String(image?.url ?? '')
}

function optionNameMatches(name: unknown, ...expected: string[]): boolean {
  const normalized = String(name ?? '').trim().toLowerCase()
  return expected.includes(normalized)
}

function optionValues(product: ShopifyProduct | null | undefined, role: 'color' | 'size'): string[] {
  const names = role === 'color' ? ['color', 'colour', '颜色', '顏色'] : ['size', '尺寸', '尺码', '尺碼']
  return product?.options?.find(option => optionNameMatches(option.name, ...names))?.values ?? []
}

function selectedOptionValue(variant: ShopifyProductVariant, role: 'color' | 'size'): string {
  const names = role === 'color' ? ['color', 'colour', '颜色', '顏色'] : ['size', '尺寸', '尺码', '尺碼']
  return String(variant.selectedOptions?.find(option => optionNameMatches(option.name, ...names))?.value ?? '')
}

function mapVariant(variant: ShopifyProductVariant, product: ShopifyProduct, source = variant): ProductVariant {
  const price = moneyAmount(variant.price ?? productPrice(product))
  const compareAt = originalPrice(moneyAmount(variant.compareAtPrice), price)
  return {
    skuId: String(variant.id ?? ''),
    ...(imageUrl(variant.image) ? { image: imageUrl(variant.image) } : {}),
    title: String(variant.title ?? ''),
    colorId: selectedOptionValue(source, 'color'),
    sizeId: selectedOptionValue(source, 'size'),
    price,
    ...(compareAt != null ? { originalPrice: compareAt } : {}),
    available: Boolean(variant.availableForSale),
  }
}

export function mapShopifyProductCard(product?: ShopifyProduct | null): ProductCard {
  const variants = variantsOf(product)
  const priceMoney = productPrice(product)
  const price = moneyAmount(priceMoney)
  const compareAt = originalPrice(moneyAmount(productCompareAtPrice(product)), price)
  const available = product?.availableForSale ?? variants.some(variant => Boolean(variant.availableForSale))
  const image = imageUrl(product?.featuredImage) || imageUrl(product?.images?.nodes?.[0])
  const quickAddVariant = variants.length === 1 && variants[0]?.availableForSale ? variants[0] : undefined

  return {
    id: String(product?.id ?? ''),
    slug: String(product?.handle ?? ''),
    title: String(product?.title ?? ''),
    image,
    price,
    ...(compareAt != null ? { originalPrice: compareAt } : {}),
    currency: moneyCurrency(priceMoney),
    available: Boolean(available),
    ...(quickAddVariant
      ? {
          quickAdd: {
            skuId: String(quickAddVariant.id ?? ''),
            variant: String(quickAddVariant.title ?? ''),
          },
        }
      : {}),
  }
}

export function mapShopifyProductDetail(product?: ShopifyProduct | null, source: ShopifyProduct | null | undefined = product): ProductDetail {
  const detailImages: ProductDetailImage[] = []
  const detailUrls = new Set<string>()
  for (const node of product?.detailImages?.references?.nodes ?? []) {
    const image = node.image
    const url = imageUrl(image)
    if (!url || detailUrls.has(url)) continue
    detailUrls.add(url)
    detailImages.push({ url, alt: String(image?.altText || product?.title || ''),
      ...(image?.width ? { width: image.width } : {}), ...(image?.height ? { height: image.height } : {}) })
  }
  for (const image of mapShopifyDescriptionImages(product?.descriptionHtml, product?.title ?? '')) {
    if (detailUrls.has(image.url)) continue
    detailUrls.add(image.url)
    detailImages.push(image)
  }
  const excludedUrls = new Set((product?.excludedGalleryImages?.references?.nodes ?? []).map(node => imageUrl(node.image)))
  const images = [...new Set((product?.images?.nodes ?? [])
    .map(imageUrl)
    .filter(url => Boolean(url) && !detailUrls.has(url) && !excludedUrls.has(url)))]
  const fallbackImage = imageUrl(product?.featuredImage)
  if (!images.length && fallbackImage && !detailUrls.has(fallbackImage) && !excludedUrls.has(fallbackImage)) images.push(fallbackImage)

  const sourceVariants = new Map(variantsOf(source).map(variant => [variant.id, variant]))
  const localizedValue = (value: string, role: 'color' | 'size') => {
    for (const variant of variantsOf(product)) {
      const original = sourceVariants.get(variant.id)
      if (!original || selectedOptionValue(original, role) !== value) continue
      const names = role === 'color' ? ['color', 'colour', '颜色', '顏色'] : ['size', '尺寸', '尺码', '尺碼']
      const index = original.selectedOptions?.findIndex(option => optionNameMatches(option.name, ...names)) ?? -1
      return String(variant.selectedOptions?.[index]?.value ?? value)
    }
    return value
  }
  const colorOption = source?.options?.find(option => optionNameMatches(option.name, 'color', 'colour', '颜色', '顏色'))
  const colors: ProductColor[] = optionValues(source, 'color').map(value => {
    const image = variantsOf(product).find(variant => selectedOptionValue(sourceVariants.get(variant.id) ?? variant, 'color') === value && imageUrl(variant.image))?.image
    const swatch = colorOption?.optionValues?.find(option => option.name === value)?.swatch?.color || productColorSwatch(value)
    return { id: value, name: localizedValue(value, 'color'), ...(swatch ? { swatch } : {}), ...(imageUrl(image) ? { image: imageUrl(image) } : {}) }
  })
  const sizes: ProductSize[] = optionValues(source, 'size').map(value => ({ id: value, label: localizedValue(value, 'size') }))
  const variants = variantsOf(product).map(variant => {
    const original = sourceVariants.get(variant.id)
    if (!original) throw new Error('Product option identity is unavailable')
    return mapVariant(variant, product ?? {}, original)
  })
  const variantImages = new Map<string, Set<string>>()
  for (const variant of variants) {
    if (!variant.image || !variant.colorId || detailUrls.has(variant.image)) continue
    const owners = variantImages.get(variant.image) ?? new Set<string>()
    owners.add(variant.colorId)
    variantImages.set(variant.image, owners)
  }
  const galleryImagesByColor = Object.fromEntries(colors.map(color => [color.id,
    images.filter(url => !variantImages.has(url) || variantImages.get(url)!.has(color.id)),
  ]))
  const content = mapShopifyProductDescription(product?.descriptionHtml)
  const remainingHtml = content.unrecognizedHtml || (!content.features.length && !content.specGroups.length ? product?.descriptionHtml : '')

  return {
    ...mapShopifyProductCard(product),
    description: content.description ?? String(product?.description ?? ''),
    ...(remainingHtml
      ? { descriptionHtml: sanitizeHtml(remainingHtml, { allowedTags: sanitizeHtml.defaults.allowedTags, allowedAttributes: { a: ['href', 'title'], '*': ['id'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'] }, allowProtocolRelative: false }) }
      : {}),
    subtitle: String(product?.seo?.description ?? ''),
    images,
    galleryImagesByColor,
    detailImages,
    colors,
    sizes,
    variants,
    features: content.features,
    specGroups: content.specGroups,
    videos: mapShopifyProductVideos(product?.media?.nodes ?? [], product?.title ?? ''),
  }
}
