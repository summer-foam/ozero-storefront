import { describe, expect, it, vi } from 'vitest'
import { createSearchEvents } from '../../../services/analytics/search-events'

describe('successful search results', () => {
  it('includes empty results once, allows retry after failure, ignores stale results and pagination', () => {
    const send = vi.fn(); const searches = createSearchEvents(send)
    searches.result({ key: 'a', currentKey: 'b', term: 'gloves', count: 4, success: true, allowed: true })
    searches.result({ key: 'b', currentKey: 'b', term: 'winter', count: 0, success: false, allowed: true })
    expect(send).not.toHaveBeenCalled()
    searches.result({ key: 'b', currentKey: 'b', term: 'winter', count: 0, success: true, allowed: true })
    searches.result({ key: 'b', currentKey: 'b', term: 'winter', count: 20, success: true, allowed: true })
    expect(send).toHaveBeenCalledExactlyOnceWith({ searchTerm: 'winter', resultsCount: 0 })
  })
  it('does not replay denied searches on a later consent grant or send sensitive words', () => {
    const send = vi.fn(); const searches = createSearchEvents(send)
    searches.result({ key: 'a', currentKey: 'a', term: 'gloves', count: 1, success: true, allowed: false })
    searches.result({ key: 'a', currentKey: 'a', term: 'gloves', count: 1, success: true, allowed: true })
    searches.result({ key: 'b', currentKey: 'b', term: 'me@example.com', count: 0, success: true, allowed: true })
    expect(send).not.toHaveBeenCalled()
  })
})
