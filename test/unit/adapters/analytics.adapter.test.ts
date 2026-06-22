import { describe, it, expect } from 'vitest'
import { toAccessLog } from '../../../services/adapters/analytics.adapter'

describe('toAccessLog', () => {
  it('maps a known event (view_product) to its backend code', () => {
    expect(
      toAccessLog({ name: 'view_product', payload: { targetId: 123 } }),
    ).toEqual({ contents: 'view_product', behavior: 3, behaviorType: 0, targetId: 123 })
  })

  it('uses explicit contents when provided', () => {
    expect(
      toAccessLog({ name: 'view_product', payload: { targetId: 5, contents: 'Thermal Gloves' } }),
    ).toEqual({ contents: 'Thermal Gloves', behavior: 3, behaviorType: 0, targetId: 5 })
  })

  it('passes raw backend codes through for unmapped events (escape hatch)', () => {
    expect(
      toAccessLog({ name: 'add_to_cart', payload: { behavior: 7, behaviorType: 1, targetId: 9 } }),
    ).toEqual({ contents: 'add_to_cart', behavior: 7, behaviorType: 1, targetId: 9 })
  })

  it('defaults targetId to 0 and behaviorType to Browse', () => {
    expect(
      toAccessLog({ name: 'view_product', payload: {} }),
    ).toEqual({ contents: 'view_product', behavior: 3, behaviorType: 0, targetId: 0 })
  })

  it('returns null for an unknown event with no raw behavior code', () => {
    expect(toAccessLog({ name: 'mystery', payload: { targetId: 1 } })).toBeNull()
  })
})
