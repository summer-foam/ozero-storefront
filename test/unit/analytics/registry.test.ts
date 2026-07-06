import { describe, it, expect, beforeEach } from 'vitest'
import { emit, registerSink, resetSinks, setAnalyticsConsentResolver } from '../../../services/analytics/registry'
import type { AnalyticsEvent } from '../../../types/analytics'

const event: AnalyticsEvent = { name: 'view_product', payload: { targetId: 1 } }

describe('analytics registry', () => {
  beforeEach(() => resetSinks())

  it('fans an event out to every registered sink', () => {
    const a: AnalyticsEvent[] = []
    const b: AnalyticsEvent[] = []
    registerSink({ send: (e) => a.push(e) })
    registerSink({ send: (e) => b.push(e) })
    emit(event)
    expect(a).toEqual([event])
    expect(b).toEqual([event])
  })

  it('skips consent-aware sinks until the required category is allowed', () => {
    const received: AnalyticsEvent[] = []
    registerSink({ requiredConsent: ['analytics'], send: (e) => received.push(e) })

    setAnalyticsConsentResolver(() => false)
    emit(event)
    expect(received).toEqual([])

    setAnalyticsConsentResolver((category) => category === 'analytics')
    emit(event)
    expect(received).toEqual([event])
  })

  it('requires every declared consent category', () => {
    const received: AnalyticsEvent[] = []
    registerSink({ requiredConsent: ['analytics', 'marketing'], send: (e) => received.push(e) })

    setAnalyticsConsentResolver((category) => category === 'analytics')
    emit(event)
    expect(received).toEqual([])

    setAnalyticsConsentResolver(() => true)
    emit(event)
    expect(received).toEqual([event])
  })

  it('isolates a throwing sink so others still receive the event', () => {
    const received: AnalyticsEvent[] = []
    registerSink({ send: () => { throw new Error('boom') } })
    registerSink({ send: (e) => received.push(e) })
    expect(() => emit(event)).not.toThrow()
    expect(received).toEqual([event])
  })

  it('is a no-op with no sinks registered', () => {
    expect(() => emit(event)).not.toThrow()
  })
})
