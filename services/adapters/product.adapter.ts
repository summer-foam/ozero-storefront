import type { ProductCard, ProductDetail } from '~~/types/product'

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
  return {
    ...mapProductCard(raw),
    description: String(raw?.description ?? raw?.detailInfo ?? '')
  }
}
