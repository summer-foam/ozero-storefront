import { createEvent } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../../../server/api/shopify/orders/track.post'
const mocks = vi.hoisted(() => ({ lookup: vi.fn(), enrich: vi.fn(), captcha: vi.fn(), guard: vi.fn() }))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => ({ public: {}, shopify: {}, seventeenTrack: { apiKey: 'private-key' } }) }))
vi.mock('../../../server/utils/shopify/admin', () => ({ createShopifyAdminClient: () => ({}) }))
vi.mock('../../../server/utils/security/route-guards', () => ({ guardPublicMutation: (...args: unknown[]) => mocks.guard(...args) }))
vi.mock('../../../server/utils/shopify/guest-order', () => ({ lookupGuestOrder: mocks.lookup, parseGuestOrderInput: () => ({}), GuestOrderError: class extends Error {} }))
vi.mock('../../../server/utils/security/turnstile', () => ({ verifyTurnstile: mocks.captcha, TurnstileError: class extends Error {} }))
vi.mock('../../../server/utils/seventeen-track/runtime', () => ({ enrichOrderShipments: mocks.enrich }))
function event() { return createEvent({ headers: {} } as never, { setHeader: vi.fn(), getHeader: vi.fn(), end: vi.fn() } as never) }
describe('guest tracking authorization ordering', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.guard.mockImplementation(async (_event, _options, action) => action({ clientIp: '127.0.0.1' }))
    mocks.lookup.mockImplementation(async (_input, _client, _now, enrich) => {
      const order = { shipments: [{ status: 'in_transit', tracking: [{ number: 'TRACK123' }] }] }
      await enrich?.(order, { countryCode: 'JP' })
      return order
    })
  })
  it('enriches only after CAPTCHA and exact order matching', async () => {
    const result = await handler(event())
    expect(result).toHaveProperty('shipments')
    expect(mocks.enrich).toHaveBeenCalledWith(expect.any(Array), { apiKey: 'private-key' }, undefined, { countryCode: 'JP' })
    expect(mocks.captcha.mock.invocationCallOrder[0]).toBeLessThan(mocks.lookup.mock.invocationCallOrder[0]!)
    expect(mocks.lookup.mock.invocationCallOrder[0]).toBeLessThan(mocks.enrich.mock.invocationCallOrder[0]!)
  })
  it.each(['lookup', 'captcha'] as const)('does not spend API quota when %s fails', async dependency => {
    mocks[dependency].mockRejectedValue(new Error('Denied'))
    await handler(event())
    expect(mocks.enrich).not.toHaveBeenCalled()
  })
})
