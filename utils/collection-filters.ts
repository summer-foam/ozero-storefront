import type { CollectionFilters, SortKey } from '~~/types/collection'

type QueryValue = string | (string | null)[] | null | undefined
type Query = Record<string, QueryValue>

export const SORT_OPTIONS: { key: SortKey; label: string; value: number }[] = [
  { key: 'featured', label: 'Featured', value: 2 },
  { key: 'best-selling', label: 'Best Selling', value: 0 },
  { key: 'newest', label: 'Date, New to Old', value: 1 },
]
// Verified against tarbo.com/category/bras and its live category API on 2026-09-01.

export const DEFAULT_SORT: SortKey = 'featured'
const IN_STOCK_VALUE = 'in-stock'

const SORT_KEYS = new Set(SORT_OPTIONS.map(o => o.key))

function first(v: QueryValue): string | undefined {
  const val = Array.isArray(v) ? v[0] : v
  return val ?? undefined
}

export function sortByValue(sort: SortKey): number {
  return SORT_OPTIONS.find(o => o.key === sort)?.value ?? 2
}

export function parseFilters(query: Query): CollectionFilters {
  const sortRaw = first(query.sort)
  const sort: SortKey = sortRaw && SORT_KEYS.has(sortRaw as SortKey) ? (sortRaw as SortKey) : DEFAULT_SORT

  const pageNum = Number(first(query.page))
  const page = Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1

  const filters: CollectionFilters = { sort, page, specs: {} }

  if (first(query.availability) === IN_STOCK_VALUE) {
    filters.inStockOnly = true
  }

  const price = first(query.price)
  const priceMatch = price?.match(/^(\d+(?:\.\d+)?)?-(\d+(?:\.\d+)?)?$/)
  if (priceMatch && (priceMatch[1] || priceMatch[2])) {
    const min = priceMatch[1] ? Number(priceMatch[1]) : undefined
    const max = priceMatch[2] ? Number(priceMatch[2]) : undefined
    if ((min == null || Number.isFinite(min)) && (max == null || Number.isFinite(max)) && (min == null || max == null || min <= max)) {
      filters.minPrice = min
      filters.maxPrice = max
    }
  }

  for (const [key, value] of Object.entries(query)) {
    if (!key.startsWith('spec_')) continue
    const id = key.slice('spec_'.length)
    const raw = first(value)
    if (!id || !raw) continue
    filters.specs[id] = raw.split(',').filter(Boolean)
  }

  return filters
}

export function filtersToQuery(filters: CollectionFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.sort !== DEFAULT_SORT) query.sort = filters.sort
  if (filters.page > 1) query.page = String(filters.page)
  if (filters.minPrice != null || filters.maxPrice != null) {
    query.price = `${filters.minPrice ?? ''}-${filters.maxPrice ?? ''}`
  }
  if (filters.inStockOnly) query.availability = IN_STOCK_VALUE
  for (const [id, values] of Object.entries(filters.specs)) {
    if (values.length) query[`spec_${id}`] = values.join(',')
  }
  return query
}

export function filtersToBody(
  filters: CollectionFilters,
  keyName: string,
  pageSize: number,
  pageIndex: number,
): Record<string, unknown> {
  return {
    page: { pageIndex, pageSize },
    // TODO(backend): GetCategroysProduct documents `keyName` as a search keyword;
    // confirm it accepts the category keyName (slug) for category listing.
    keyName,
    // TODO(backend): confirm the API treats minPrice/maxPrice 0 as "no bound"
    // rather than a literal 0 filter (which would return zero products).
    minPrice: filters.minPrice ?? 0,
    maxPrice: filters.maxPrice ?? 0,
    sortBy: sortByValue(filters.sort),
    specList: Object.entries(filters.specs)
      .filter(([, ids]) => ids.length)
      .map(([id, valueIds]) => ({ id: Number(id), valueIds })),
  }
}
