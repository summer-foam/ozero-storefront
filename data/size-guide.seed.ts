import type { SizeGuideGroup } from '~~/types/size-guide'

// Supplied and confirmed for all products by OZERO, 2026-09-14.
// Initial migration/test fixture only. Runtime data comes from Shopify Metaobjects.
// Source: docs/assets/size-guide-source.jpg. Never use this as a runtime fallback.
export const SIZE_GUIDE_GROUPS: readonly SizeGuideGroup[] = [
  {
    id: 'children',
    rows: [
      { size: 14, height: [100, 120], weight: [18, 25] },
      { size: 15, height: [120, 135], weight: [25, 32] },
      { size: 16, height: [135, 150], weight: [32, 40] },
      { size: 17, height: [150, 165], weight: [40, 50] },
    ],
  },
  {
    id: 'women',
    rows: [
      { size: 18, height: [150, 158], weight: [40, 48] },
      { size: 19, height: [158, 165], weight: [48, 55] },
      { size: 20, height: [165, 170], weight: [55, 62] },
      { size: 21, height: [170, 175], weight: [62, 70] },
      { size: 22, height: [175], weight: [70] },
    ],
  },
  {
    id: 'men',
    rows: [
      { size: 22, height: [165, 175], weight: [55, 68] },
      { size: 23, height: [175, 180], weight: [68, 75] },
      { size: 24, height: [180, 185], weight: [75, 85] },
      { size: 25, height: [185, 190], weight: [85, 95] },
      // These overlapping recommendations intentionally match the supplied chart.
      { size: 26, height: [190], weight: [95] },
      { size: 27, height: [190], weight: [100] },
    ],
  },
]
