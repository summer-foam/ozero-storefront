import { describe, expect, it } from 'vitest'
import { mapShopifySizeGuide } from '~~/services/adapters/shopify-size-guide.adapter'

function entry(category = 'men', size = '26', overrides: Record<string, string> = {}) {
  return { fields: Object.entries({ category, size, height_min_cm: '190', weight_min_kg: '95', ...overrides }).map(([key, value]) => ({ key, value })) }
}

describe('Shopify size guide adapter', () => {
  it('groups and orders remote rows, preserving open bounds and duplicate sizes across categories', () => {
    const groups = mapShopifySizeGuide([
      entry('men', '27', { weight_min_kg: '100' }),
      entry('women', '22', { height_min_cm: '175', weight_min_kg: '70' }),
      entry(), entry('men', '22', { height_min_cm: '165', height_max_cm: '175', weight_min_kg: '55', weight_max_kg: '68' }),
    ])
    expect(groups.map(group => group.id)).toEqual(['women', 'men'])
    expect(groups[1]!.rows).toEqual([
      { size: 22, height: [165, 175], weight: [55, 68] },
      { size: 26, height: [190], weight: [95] },
      { size: 27, height: [190], weight: [100] },
    ])
  })

  it.each([
    { size: 'abc' }, { size: '22.5' }, { height_min_cm: '' }, { height_min_cm: '-1' },
    { height_max_cm: '180' }, { weight_min_kg: 'Infinity' }, { weight_max_kg: 'oops' }, { category: 'other' },
  ])('rejects invalid merchant data instead of publishing misleading measurements: %j', (fields) => {
    expect(() => mapShopifySizeGuide([entry('men', '26', fields)])).toThrow()
  })

  it('rejects duplicate sizes within a category and leaves an empty source empty', () => {
    expect(() => mapShopifySizeGuide([entry(), entry()])).toThrow()
    expect(mapShopifySizeGuide([])).toEqual([])
  })
})
