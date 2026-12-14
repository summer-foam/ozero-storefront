import type { CollectionFilters } from '~~/types/collection'
import type { FilterFacet, FilterFacetValue, SpecData } from '~~/types/spec'
import { productColorSwatch } from './product-color'

export type ShopifyCollectionFilter =
  | { variantOption: { name: string; value: string } }
  | { price: { min?: number; max?: number } }
  | { available: boolean }

export interface ShopifyFilter {
  id: string
  label?: string | null
  values?: Array<{
    id?: string
    label?: string
    count?: number
    input?: string
    swatch?: { color?: string | null; image?: { image?: { url?: string | null } | null } | null } | null
  }>
}

type FilterEntry = NonNullable<ShopifyFilter['values']>[number]
type OptionName = NonNullable<FilterFacet['optionName']>
const FACETS = [{ id: '5', name: 'Color' }, { id: '6', name: 'Size' }] as const
const LEGACY_VALUES = new Map<string, Map<string, string>>([
  ['5', new Map([['11', 'Black'], ['12', 'Sand'], ['13', 'Navy']])],
  ['6', new Map([['21', 'S'], ['22', 'M'], ['23', 'L']])],
])

function inputOf(value: FilterEntry): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value.input ?? '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}
  } catch { return {} }
}

function optionName(name: unknown): OptionName | undefined {
  if (typeof name !== 'string') return undefined
  return (['Color', 'Colour', 'Size'] as const).find(option => option.toLowerCase() === name.toLowerCase())
}

function validOptionValue(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= 100 && ![...value].some(character => {
    const code = character.charCodeAt(0)
    return code < 32 || (code >= 127 && code <= 159)
  })
}

function variantOption(entry: FilterEntry) {
  const option = inputOf(entry).variantOption
  if (!option || typeof option !== 'object' || !('name' in option) || !('value' in option)) return
  if (typeof option.name === 'string' && option.name.trim() && validOptionValue(option.value)) {
    return { name: option.name, value: option.value }
  }
}

export function shopifyFilterOptionName(filter: ShopifyFilter): OptionName | undefined {
  const prefix = 'filter.v.option.'
  const fromId = filter.id.startsWith(prefix) ? optionName(filter.id.slice(prefix.length)) : undefined
  if (fromId) return fromId
  for (const entry of filter.values ?? []) {
    const option = variantOption(entry)
    if (option) return optionName(option.name)
  }
}

export function mapShopifySpecData(filters: ShopifyFilter[]): SpecData {
  const price = filters.find(filter => filter.id === 'filter.v.price')?.values?.[0]
  const range = price ? inputOf(price).price as { max?: number } | undefined : undefined
  const facets: FilterFacet[] = []
  const options = filters.map(filter => ({ filter, optionName: shopifyFilterOptionName(filter) }))
  for (const facet of FACETS) {
    const matches = (name: OptionName | undefined) => name === facet.name || (facet.name === 'Color' && name === 'Colour')
    const source = options.find(({ filter, optionName }) => matches(optionName) && filter.id === `filter.v.option.${optionName?.toLowerCase()}`)
      ?? options.find(({ optionName }) => matches(optionName))
    if (!source) continue
    const values = new Map<string, FilterFacetValue>()
    for (const entry of source.filter.values ?? []) {
      const option = variantOption(entry)
      if (!option || optionName(option.name) !== source.optionName || values.has(option.value)) continue
      if (typeof entry.count === 'number' && entry.count <= 0) continue
      const value: FilterFacetValue = { id: option.value, label: entry.label || option.value }
      if (facet.name === 'Color') {
        const image = entry.swatch?.image?.image?.url
        const color = entry.swatch?.color || productColorSwatch(option.value)
        if (image) Object.assign(value, { swatch: image, type: 0 })
        else if (color) Object.assign(value, { swatch: color, type: 1 })
      }
      values.set(value.id, value)
    }
    if (values.size) facets.push({ id: facet.id, name: source.filter.label || facet.name, optionName: source.optionName, values: [...values.values()] })
  }
  return {
    facets,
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

export function normalizeShopifySpecValue(facetId: string, valueId: string): string {
  return LEGACY_VALUES.get(facetId)?.get(valueId) ?? valueId
}

export function normalizeShopifySpecMap(specs: Record<string, string[]>): Record<string, string[]> {
  return Object.fromEntries(Object.entries(specs).map(([id, values]) => [id, [...new Set(values.map(value => normalizeShopifySpecValue(id, value)))]]))
}

export function toShopifyCollectionFilters(filters: CollectionFilters, facets?: FilterFacet[]): ShopifyCollectionFilter[] {
  const result: ShopifyCollectionFilter[] = []
  for (const [id, selected] of Object.entries(normalizeShopifySpecMap(filters.specs))) {
    const facet = FACETS.find(facet => facet.id === id)
    if (!facet) throw new Error('Unknown collection specification')
    const actualName = facets?.find(item => item.id === id)?.optionName
    const name = id === '5' && actualName === 'Colour' ? actualName : facet.name
    for (const value of selected) {
      if (!validOptionValue(value)) throw new Error('Invalid collection specification value')
      result.push({ variantOption: { name, value } })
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
