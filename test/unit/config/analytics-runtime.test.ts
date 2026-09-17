import { describe, expect, it } from 'vitest'
import { parseAnalyticsConfig, isAnalyticsAllowed } from '../../../config/analytics-runtime'

describe('analytics deployment gate', () => {
  it('does not treat false strings or missing IDs as enabled', () => {
    expect(parseAnalyticsConfig({ enabled: 'false' }).enabled).toBe(false)
    expect(isAnalyticsAllowed(parseAnalyticsConfig({ enabled: true, environment: 'production', allowedHosts: 'www.ozero.com' }), 'www.ozero.com', false)).toBe(false)
  })
  it('rejects production on preview hosts, with mock data or debug', () => {
    const config = parseAnalyticsConfig({ enabled: 'true', environment: 'production', gtmId: 'GTM-ABC123', allowedHosts: 'ozero.com,www.ozero.com,preview.test' })
    expect(isAnalyticsAllowed(config, 'ozero.com', false)).toBe(true)
    expect(isAnalyticsAllowed(config, 'www.ozero.com', false)).toBe(false)
    expect(isAnalyticsAllowed(config, 'preview.test', false)).toBe(false)
    expect(isAnalyticsAllowed(config, 'ozero.com', true)).toBe(false)
    expect(isAnalyticsAllowed({ ...config, debug: true }, 'ozero.com', false)).toBe(false)
  })
  it('requires an exact test host and refuses the production host in test mode', () => {
    const config = parseAnalyticsConfig({ enabled: true, environment: 'test', gtmId: 'GTM-TEST01', allowedHosts: 'localhost,preview.test' })
    expect(isAnalyticsAllowed(config, 'localhost', true)).toBe(true)
    expect(isAnalyticsAllowed(config, 'evilpreview.test', false)).toBe(false)
    expect(isAnalyticsAllowed({ ...config, allowedHosts: ['www.ozero.com'] }, 'www.ozero.com', false)).toBe(false)
  })
  it('supports the canonical apex only with explicit production opt-in', () => {
    const config = parseAnalyticsConfig({ enabled: true, environment: 'production', gtmId: 'GTM-ABC123', allowedHosts: 'ozero.com,ozero.cc' })
    expect(isAnalyticsAllowed(config, 'ozero.com', false)).toBe(true)
    expect(isAnalyticsAllowed(config, 'ozero.cc', false)).toBe(false)
    expect(isAnalyticsAllowed({ ...config, enabled: false }, 'ozero.com', false)).toBe(false)
    expect(isAnalyticsAllowed({ ...config, environment: 'test' }, 'ozero.com', false)).toBe(false)
    expect(isAnalyticsAllowed(config, 'ozero.com', true)).toBe(false)
    expect(isAnalyticsAllowed({ ...config, debug: true }, 'ozero.com', false)).toBe(false)
  })
})
