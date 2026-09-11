import { describe, expect, it } from 'vitest'
import { createAnalyticsRegistry } from '../../../services/analytics/registry'
import type { AnalyticsEvent } from '../../../types/analytics'

describe('application analytics registry', () => {
  it('isolates applications, failing sinks, and unregisters on disposal', async () => {
    const one = createAnalyticsRegistry(); const two = createAnalyticsRegistry()
    const received: AnalyticsEvent[] = []
    one.register({ send: () => { throw new Error('private') } })
    one.register({ send: async () => { throw new Error('async private') } })
    const remove = one.register({ send: event => { received.push(event) } })
    const event = { name: 'page_view', payload: {} }
    two.emit(event); expect(received).toEqual([])
    one.emit(event); await Promise.resolve(); expect(received).toEqual([event])
    remove(); one.emit(event); await Promise.resolve(); expect(received).toEqual([event])
    one.dispose(); one.emit(event); expect(received).toEqual([event])
  })
})
