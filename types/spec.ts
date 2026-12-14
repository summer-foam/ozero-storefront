export interface FilterFacetValue {
  id: string
  label: string
  /** Swatch image URL or hex colour; present for colour-type values. */
  swatch?: string
  /** 0 = image swatch, 1 = hex colour, undefined = plain text. */
  type?: number
}

export interface FilterFacet {
  id: string
  name: string
  optionName?: 'Color' | 'Colour' | 'Size'
  values: FilterFacetValue[]
}

export interface SpecData {
  facets: FilterFacet[]
  maxPrice: number
}
