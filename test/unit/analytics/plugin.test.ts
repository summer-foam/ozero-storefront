import { describe, expect, it, vi } from 'vitest'
import { createGoogleTransport } from '../../../services/analytics/google-transport'

const permissions = { ready: true, analytics: true, marketing: true, saleOfData: true }
describe('Google transport lifecycle', () => {
  it('loads once and applies consent before destinations and queued business events', async () => {
    const order: string[] = []
    let resolve!: () => void
    const load = vi.fn(() => new Promise<void>(done => { resolve = done }))
    const transport = createGoogleTransport({
      load, push: value => { order.push(String(value.event)) },
      context: () => ({ page_location: 'https://www.ozero.com/' }),
      ready: () => { order.push('business') }, fail: vi.fn(),
    })
    transport.update(permissions)
    transport.update(permissions)
    expect(load).toHaveBeenCalledTimes(1)
    resolve(); await Promise.resolve(); await Promise.resolve()
    expect(order).toEqual(['ozero_consent_update', 'ozero_analytics_ready', 'ozero_ads_ready', 'business'])
    transport.update(permissions)
    expect(order.filter(value => value === 'ozero_analytics_ready')).toHaveLength(1)
    expect(order.filter(value => value === 'ozero_consent_update')).toHaveLength(1)
    transport.update({ ...permissions, marketing: false })
    expect(order.filter(value => value === 'ozero_consent_update')).toHaveLength(2)
  })
  it('uses latest permissions when loading finishes and never loads for unknown consent', async () => {
    const push = vi.fn(); let resolve!: () => void
    const load = vi.fn(() => new Promise<void>(done => { resolve = done }))
    const transport = createGoogleTransport({ load, push, context: () => ({}), ready: vi.fn(), fail: vi.fn() })
    transport.update({ ...permissions, ready: false })
    expect(load).not.toHaveBeenCalled()
    transport.update(permissions)
    transport.update({ ...permissions, analytics: false, marketing: false })
    resolve(); await Promise.resolve(); await Promise.resolve()
    expect(push.mock.calls.map(call => call[0].event)).toEqual(['ozero_consent_update'])
    expect(push.mock.calls[0]?.[0].ozero_consent.analytics_storage).toBe('denied')
  })
  it('isolates script failure and ignores a late completion after disposal', async () => {
    const fail = vi.fn()
    const transport = createGoogleTransport({ load: () => Promise.reject(new Error('blocked')), push: vi.fn(), context: () => ({}), ready: vi.fn(), fail })
    expect(() => transport.update(permissions)).not.toThrow()
    await Promise.resolve(); await Promise.resolve()
    expect(fail).toHaveBeenCalledOnce()
    const push = vi.fn(); let resolve!: () => void
    const second = createGoogleTransport({ load: () => new Promise<void>(done => { resolve = done }), push, context: () => ({}), ready: vi.fn(), fail })
    second.update(permissions); second.dispose(); resolve()
    await Promise.resolve(); await Promise.resolve()
    expect(push).not.toHaveBeenCalled()
  })
})
