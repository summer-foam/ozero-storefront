import { describe, expect, it } from 'vitest'
import { resolveRestockConfig } from '../../../server/utils/restock/config'
describe('restock activation guards', () => {
  it('keeps an unconfigured application disabled without creating clients', () => {
    expect(resolveRestockConfig({})).toMatchObject({ enabled: false, sendingEnabled: false, reconcileMs: 7_200_000, coalesceMs: 30_000 })
    expect(resolveRestockConfig({ enabled: 'false', sendingEnabled: 'false' }).enabled).toBe(false)
  })
  it('requires explicit single-process operation and verified non-test sender for real sends', () => {
    expect(() => resolveRestockConfig({ enabled: true })).toThrow()
    expect(() => resolveRestockConfig({ enabled: true, singleProcess: true, sendingEnabled: true }, { from: 'OZERO <onboarding@resend.dev>', resendApiKey: 'key' })).toThrow()
    expect(resolveRestockConfig({ enabled: true, singleProcess: true })).toMatchObject({ enabled: true, sendingEnabled: false })
    expect(resolveRestockConfig({ enabled: true, singleProcess: true, sendingEnabled: true, senderVerified: true, resendWebhookSecret: 'whsec_abc' }, { from: 'OZERO <mail@example.com>', resendApiKey: 'key' }).sendingEnabled).toBe(true)
  })
  it('rejects accidental high-frequency fallback scans', () => {
    expect(() => resolveRestockConfig({ reconcileSeconds: 1 })).toThrow()
    expect(resolveRestockConfig({ reconcileSeconds: '14400' }).reconcileMs).toBe(14_400_000)
  })
})
