import type { SizeGuideUnit, SizeRange } from '~~/types/size-guide'

export function formatSizeRange(range: SizeRange, measurement: 'height' | 'weight', unit: SizeGuideUnit): string {
  const factor = unit === 'metric' ? 1 : measurement === 'height' ? 1 / 2.54 : 1 / 0.45359237
  const values = range.map(value => unit === 'metric' ? String(value) : (value * factor).toFixed(1))
  return range.length === 1 ? `${values[0]}+` : values.join('–')
}
