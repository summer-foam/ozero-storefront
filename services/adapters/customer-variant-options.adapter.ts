import type { CustomerVariantOption } from '~~/types/customer-variant-options'

export interface ShopifyCustomerVariantOption { id: string; title: string; availableForSale: boolean }

export function mapCustomerVariantOptions(productTitle: string, variants: ShopifyCustomerVariantOption[]): CustomerVariantOption[] {
  return variants.filter(item => /^gid:\/\/shopify\/ProductVariant\/\d+$/.test(item.id)).map(item => ({
    id: item.id,
    title: item.title && item.title !== 'Default Title' ? item.title : productTitle,
    available: item.availableForSale === true,
  }))
}
