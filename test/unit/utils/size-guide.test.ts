import { describe, expect, it } from 'vitest'
import { SIZE_GUIDE_GROUPS } from '~~/data/size-guide.seed'
import { formatSizeRange } from '~~/utils/size-guide'

describe('size guide measurements', () => {
  it('converts from the metric source without losing open-ended ranges', () => {
    expect(formatSizeRange([100, 120], 'height', 'metric')).toBe('100–120')
    expect(formatSizeRange([100, 120], 'height', 'imperial')).toBe('39.4–47.2')
    expect(formatSizeRange([18, 25], 'weight', 'imperial')).toBe('39.7–55.1')
    expect(formatSizeRange([190], 'height', 'imperial')).toBe('74.8+')
    expect(formatSizeRange([95], 'weight', 'imperial')).toBe('209.4+')
    expect(formatSizeRange([100], 'weight', 'metric')).toBe('100+')
  })

  it('preserves all 15 supplied rows, including overlapping adult recommendations', () => {
    expect(SIZE_GUIDE_GROUPS.map(group => [group.id, group.rows.length])).toEqual([
      ['children', 4], ['women', 5], ['men', 6],
    ])
    expect(SIZE_GUIDE_GROUPS.flatMap(group => group.rows.map(row => row.size)))
      .toEqual([14, 15, 16, 17, 18, 19, 20, 21, 22, 22, 23, 24, 25, 26, 27])
    expect(SIZE_GUIDE_GROUPS[2]!.rows.slice(-2)).toEqual([
      { size: 26, height: [190], weight: [95] },
      { size: 27, height: [190], weight: [100] },
    ])
  })
})
