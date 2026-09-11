import { describe, it, expect, beforeEach } from 'vitest'
import { createAnalyticsRegistry } from '../../../services/analytics/registry'
import type { AnalyticsEvent, AnalyticsSink } from '../../../types/analytics'

let registry = createAnalyticsRegistry()
const registerSink = (sink: AnalyticsSink) => registry.register(sink)
const resetSinks = () => { registry = createAnalyticsRegistry() }
const emit = (event: AnalyticsEvent) => registry.emit(event)

const event: AnalyticsEvent = { name: 'view_product', payload: { targetId: 1 } }

describe('analytics registry', () => {
  beforeEach(() => resetSinks())

  it('fans an event out to every registered sink', () => {
    const a: AnalyticsEvent[] = []
    const b: AnalyticsEvent[] = []
    registerSink({ send: (e) => { a.push(e) } })
    registerSink({ send: (e) => { b.push(e) } })
    emit(event)
    expect(a).toEqual([event])
    expect(b).toEqual([event])
  })

  it('isolates a throwing sink so others still receive the event', () => {
    const received: AnalyticsEvent[] = []
    registerSink({ send: () => { throw new Error('boom') } })
    registerSink({ send: (e) => { received.push(e) } })
    expect(() => emit(event)).not.toThrow()
    expect(received).toEqual([event])
  })

  it('is a no-op with no sinks registered', () => {
    expect(() => emit(event)).not.toThrow()
  })
})
