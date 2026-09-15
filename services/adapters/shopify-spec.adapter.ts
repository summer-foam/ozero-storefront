import type { CollectionFilters } from '~~/types/collection'
import type { FilterFacet, SpecData } from '~~/types/spec'

export type ShopifyCollectionFilter =
  | { variantOption: { name: string; value: string } }
  | { price: { min?: number; max?: number } }
  | { available: boolean }

export interface ShopifyFilter {
  id: string
  values?: Array<{ id?: string; label?: string; count?: number; input?: string }>
}

// Preserve the pre-Shopify public URL IDs and the user-approved option order.
const FACETS: FilterFacet[] = [
  { id: '5', name: 'Color', values: [
    { id: '11', label: 'Black', swatch: '#1a1a1a', type: 1 },
    { id: '12', label: 'Sand', swatch: '#d2b48c', type: 1 },
    { id: '13', label: 'Navy', swatch: '#1e3a5f', type: 1 },
  ] },
  { id: '6', name: 'Size', values: [
    { id: '21', label: 'S' }, { id: '22', label: 'M' }, { id: '23', label: 'L' },
  ] },
]

function inputOf(value: NonNullable<ShopifyFilter['values']>[number]): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value.input ?? '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}
  } catch { return {} }
}

export function mapShopifySpecData(filters: ShopifyFilter[]): SpecData {
  const price = filters.find(filter => filter.id === 'filter.v.price')?.values?.[0]
  const range = price ? inputOf(price).price as { max?: number } | undefined : undefined
  return {
    facets: FACETS.map(facet => {
      const filter = filters.find(filter => filter.id === `filter.v.option.${facet.name.toLowerCase()}`)
      return { ...facet, values: facet.values.map(value => {
        const translated = filter?.values?.find(entry => {
          const option = inputOf(entry).variantOption as { name?: string; value?: string } | undefined
          return option?.name === facet.name && option.value === value.label
        })
        return { ...value, label: translated?.label || value.label }
      }) }
    }),
    maxPrice: typeof range?.max === 'number' && Number.isFinite(range.max) ? Math.max(0, range.max) : 0,
  }
}

export function mapShopifyCollectionCount(filters: ShopifyFilter[], available?: boolean): number | undefined {
  const values = filters.find(filter => filter.id === 'filter.v.availability')?.values
  if (!values?.length) return undefined
  let count = 0
  for (const value of values) {
    const input = inputOf(value)
    if (typeof input.available !== 'boolean' || !Number.isInteger(value.count) || value.count! < 0) return undefined
    if (available == null || input.available === available) count += value.count!
  }
  return count
}

export function toShopifyCollectionFilters(filters: CollectionFilters): ShopifyCollectionFilter[] {
  const result: ShopifyCollectionFilter[] = []
  for (const [id, selected] of Object.entries(filters.specs)) {
    const facet = FACETS.find(facet => facet.id === id)
    for (const valueId of new Set(selected)) {
      const value = facet?.values.find(value => value.id === valueId)
      if (!facet || !value) throw new Error('Unknown collection specification')
      result.push({ variantOption: { name: facet.name, value: value.label } })
    }
  }
  if (filters.minPrice != null || filters.maxPrice != null) {
    result.push({ price: {
      ...(filters.minPrice != null ? { min: filters.minPrice } : {}),
      ...(filters.maxPrice != null ? { max: filters.maxPrice } : {}),
    } })
  }
  if (filters.inStockOnly) result.push({ available: true })
  return result
}
