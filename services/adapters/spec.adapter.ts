import type { FilterFacet, FilterFacetValue, SpecData } from '~~/types/spec'

export interface RawSpecValue {
  id?: number | string
  name?: string
  value?: string
  type?: number
  sort?: number
}

export interface RawSpec {
  id?: number | string
  name?: string
  specValues?: RawSpecValue[] | null
}

export interface RawSpecsResponse {
  specVMs?: RawSpec[] | null
  maxPrice?: number
}

function mapValue(raw?: RawSpecValue): FilterFacetValue {
  return {
    id: String(raw?.id ?? ''),
    label: String(raw?.name ?? ''),
    swatch: raw?.value ? String(raw.value) : undefined,
    type: typeof raw?.type === 'number' ? raw.type : undefined,
  }
}

export function mapFilterFacet(raw?: RawSpec): FilterFacet {
  return {
    id: String(raw?.id ?? ''),
    name: String(raw?.name ?? ''),
    values: (raw?.specValues ?? []).map(mapValue),
  }
}

export function mapSpecData(raw?: RawSpecsResponse): SpecData {
  return {
    facets: (raw?.specVMs ?? []).map(mapFilterFacet),
    maxPrice: typeof raw?.maxPrice === 'number' ? raw.maxPrice : 0,
  }
}
