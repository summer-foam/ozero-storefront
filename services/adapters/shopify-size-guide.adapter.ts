import type { SizeGuideCategory, SizeGuideGroup, SizeGuideRow, SizeRange } from '~~/types/size-guide'

export interface ShopifySizeGuideEntry {
  fields: { key: string; value: string | null }[]
}

const categories: SizeGuideCategory[] = ['children', 'women', 'men']

export function mapShopifySizeGuide(entries: ShopifySizeGuideEntry[]): SizeGuideGroup[] {
  const groups = new Map<SizeGuideCategory, SizeGuideRow[]>()
  for (const entry of entries) {
    const fields = Object.fromEntries(entry.fields.map(field => [field.key, field.value]))
    const category = fields.category as SizeGuideCategory
    if (!categories.includes(category)) throw new Error('Invalid size guide category')
    const number = (key: string): number => {
      const raw = fields[key]?.trim()
      const value = raw ? Number(raw) : NaN
      if (!Number.isFinite(value) || value <= 0) throw new Error(`Invalid size guide ${key}`)
      return value
    }
    const range = (minKey: string, maxKey: string): SizeRange => {
      const min = number(minKey)
      if (!fields[maxKey]?.trim()) return [min]
      const max = number(maxKey)
      if (max < min) throw new Error(`Invalid size guide ${maxKey}`)
      return [min, max]
    }
    const size = number('size')
    if (!Number.isSafeInteger(size)) throw new Error('Invalid size guide size')
    const rows = groups.get(category) ?? []
    if (rows.some(row => row.size === size)) throw new Error('Duplicate size guide size in category')
    rows.push({ size, height: range('height_min_cm', 'height_max_cm'), weight: range('weight_min_kg', 'weight_max_kg') })
    groups.set(category, rows)
  }
  return categories.filter(category => groups.has(category)).map(id => ({
    id, rows: groups.get(id)!.sort((a, b) => a.size - b.size),
  }))
}
