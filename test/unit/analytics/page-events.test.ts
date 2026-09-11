import { describe, expect, it } from 'vitest'
import { createPageLifecycle } from '../../../services/analytics/page-lifecycle'

describe('successful SPA navigation identity', () => {
  it('keeps hydration/title/hash callbacks in one navigation but counts A to B to A', () => {
    const pages = createPageLifecycle('/a')
    expect(pages.complete(0)).toBe(true)
    expect(pages.commit('/a#details')).toBe(false)
    expect(pages.commit('/b')).toBe(true)
    expect(pages.complete(0)).toBe(false)
    expect(pages.complete(1)).toBe(true)
    expect(pages.commit('/a')).toBe(true)
    expect(pages.id).toBe(2)
    expect(pages.commit('/a?page=2')).toBe(true)
    expect(pages.id).toBe(3)
  })
  it('ignores failed navigation', () => {
    const pages = createPageLifecycle('/a')
    pages.complete(0)
    expect(pages.commit('/b', true)).toBe(false)
    expect(pages.id).toBe(0)
    expect(pages.ready).toBe(true)
  })
})
