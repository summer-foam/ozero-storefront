import { describe, expect, it } from 'vitest'
import { createAnalyticsRuntime } from '../../../services/analytics/runtime'
import type { Ga4Event } from '../../../types/analytics'

const context = { pageLocation: 'https://www.ozero.com/', pageTitle: 'Home', pageReferrer: '', locale: 'en', country: 'US', navigationId: 1 }
const allowed = { ready: true, analytics: true, marketing: false, saleOfData: false }
function setup(environment: 'test' | 'production' = 'test') {
  const sent: Ga4Event[] = []
  let time = 0
  const runtime = createAnalyticsRuntime({ config: { enabled: true, environment, gtmId: 'GTM-TEST01', allowedHosts: ['localhost', 'ozero.com'], debug: false, itemContractVerified: false }, hostname: environment === 'test' ? 'localhost' : 'ozero.com', isMock: false, now: () => time, send: event => { sent.push(event) } })
  runtime.setContext(context)
  return { runtime, sent, advance: (ms: number) => { time += ms } }
}

describe('analytics runtime', () => {
  it('does not replay events observed without permission', () => {
    const { runtime, sent } = setup()
    expect(runtime.track({ name: 'page_view', payload: {} })).toBe('dropped')
    runtime.setPermissions(allowed); runtime.setTransportReady(true)
    expect(sent).toEqual([])
  })
  it('preserves original context while bounded events wait for the loader', () => {
    const { runtime, sent } = setup()
    runtime.setPermissions(allowed)
    expect(runtime.track({ name: 'page_view', payload: { email: 'private' } })).toBe('queued')
    runtime.setContext({ ...context, pageLocation: 'https://www.ozero.com/about', navigationId: 2 })
    runtime.setTransportReady(true)
    expect(sent[0]?.params.page_location).toBe('https://www.ozero.com/')
    expect(JSON.stringify(sent)).not.toContain('private')
  })
  it('caps the queue and drops expired entries', () => {
    const { runtime, sent, advance } = setup(); runtime.setPermissions(allowed)
    for (let i = 0; i < 60; i++) runtime.track({ name: 'newsletter_popup_view', payload: {} })
    runtime.setTransportReady(true); expect(sent).toHaveLength(50)
    runtime.setTransportReady(false); runtime.track({ name: 'page_view', payload: {} }); advance(10_001)
    runtime.setTransportReady(true); expect(sent).toHaveLength(50)
  })
  it('clears queued data on withdrawal and deduplicates only accepted views', () => {
    const { runtime, sent } = setup()
    expect(runtime.trackOnce('page', { name: 'page_view', payload: {} })).toBe('dropped')
    runtime.setPermissions(allowed)
    expect(runtime.trackOnce('page', { name: 'page_view', payload: {} })).toBe('queued')
    runtime.setPermissions({ ...allowed, analytics: false }); runtime.setTransportReady(true)
    expect(sent).toHaveLength(0)
    runtime.setPermissions(allowed)
    expect(runtime.trackOnce('page', { name: 'page_view', payload: {} })).toBe('sent')
    expect(runtime.trackOnce('page', { name: 'page_view', payload: {} })).toBe('dropped')
  })
  it('blocks unverified production ecommerce without blocking ordinary page events', () => {
    const { runtime, sent } = setup('production'); runtime.setPermissions(allowed); runtime.setTransportReady(true)
    expect(runtime.track({ name: 'view_item', payload: { currency: 'USD', items: [{ productId: 'gid://shopify/Product/1', name: 'Gloves', price: 10, quantity: 1 }] } })).toBe('dropped')
    expect(runtime.track({ name: 'begin_checkout', payload: { currency: 'USD', items: [{ productId: 'gid://shopify/Product/1', name: 'Gloves', price: 10, quantity: 1 }] } })).toBe('dropped')
    expect(runtime.track({ name: 'page_view', payload: {} })).toBe('sent')
    expect(sent).toHaveLength(1)
  })
  it('preserves AppLovin click attribution only with marketing permission and strips it on withdrawal', () => {
    const { runtime, sent } = setup()
    const landing = { ...context, pageLocation: 'https://www.ozero.com/product/gloves?aleid=al_click_123&alart=al_art_456&token=secret' }
    runtime.setPermissions({ ...allowed, marketing: true })
    runtime.setContext(landing)
    expect(runtime.getState().context.pageLocation).toBe('https://www.ozero.com/product/gloves?aleid=al_click_123&alart=al_art_456')

    expect(runtime.track({ name: 'page_view', payload: {} })).toBe('queued')
    runtime.setPermissions({ ...allowed, marketing: false })
    expect(runtime.getState().context.pageLocation).toBe('https://www.ozero.com/product/gloves')

    runtime.setTransportReady(true)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.params.page_location).toBe('https://www.ozero.com/product/gloves')
  })
  it('stops after dispose', () => {
    const { runtime } = setup(); runtime.setPermissions(allowed); runtime.setTransportReady(true)
    runtime.dispose()
    expect(runtime.track({ name: 'page_view', payload: {} })).toBe('dropped')
  })
})
