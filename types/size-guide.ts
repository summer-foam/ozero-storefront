export type SizeGuideUnit = 'metric' | 'imperial'
export type SizeGuideCategory = 'children' | 'women' | 'men'
/** A single value means an inclusive lower bound (e.g. 190+). */
export type SizeRange = readonly [number] | readonly [number, number]

export interface SizeGuideRow {
  size: number
  height: SizeRange
  weight: SizeRange
}

export interface SizeGuideGroup {
  id: SizeGuideCategory
  rows: readonly SizeGuideRow[]
}

export interface SizeGuideResponse {
  groups: SizeGuideGroup[]
  fetchedAt: number
}
