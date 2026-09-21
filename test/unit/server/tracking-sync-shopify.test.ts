import { createShopifyAdminClient } from '../../../server/utils/shopify/admin'
import { describe, expect, it, vi } from 'vitest'
import { createTrackingGateway } from '../../../server/utils/tracking-sync/shopify'
import { TrackingWriteRejected } from '../../../server/utils/tracking-sync/contracts'

describe('Shopify tracking gateway', () => {
  it('normalizes private fulfillment context and asks for the complete tracking array', async () => {
    const request = vi.fn().mockResolvedValue({ fulfillment: { id: 'gid://shopify/Fulfillment/1', createdAt: '2026-09-21T09:00:00Z', status: 'SUCCESS', displayStatus: 'IN_TRANSIT', trackingInfo: [{ number: 'TRACK123', company: '4PX' }], order: { cancelledAt: null, shippingAddress: { zip: '10001', countryCodeV2: 'US', phone: '+12125551234' } }, events: { nodes: [] } } })
    const result = await createTrackingGateway({ request }).fulfillment('gid://shopify/Fulfillment/1')
    expect(result?.context).toEqual({ postalCode: '10001', countryCode: 'US', phoneLast4: '1234' })
    expect(JSON.stringify(result)).not.toContain('12125551234')
    expect(result?.tracking).toEqual([{ number: 'TRACK123', company: '4PX' }])
  })
  it('searches all event pages before deciding an uncertain write is absent', async () => {
    const request = vi.fn().mockResolvedValueOnce({ fulfillment: { events: { nodes: [{ message: 'other' }], pageInfo: { hasNextPage: true, endCursor: 'page-2' } } } })
      .mockResolvedValueOnce({ fulfillment: { events: { nodes: [{ message: 'marker' }], pageInfo: { hasNextPage: false, endCursor: null } } } })
    expect(await createTrackingGateway({ request }).hasEvent('gid://shopify/Fulfillment/1', 'marker')).toBe(true)
    expect(request.mock.calls[1]?.[1]).toEqual({ id: 'gid://shopify/Fulfillment/1', after: 'page-2' })
  })
  it('classifies userErrors as definite rejection but keeps missing receipts ambiguous', async () => {
    const request = vi.fn().mockResolvedValueOnce({ fulfillmentEventCreate: { fulfillmentEvent: null, userErrors: [{ message: 'permission' }] } })
      .mockResolvedValueOnce({ fulfillmentEventCreate: { fulfillmentEvent: null, userErrors: [] } })
    const gateway = createTrackingGateway({ request })
    const event = { status: 'DELIVERED' as const, happenedAt: '2026-09-21T10:00:00Z', message: 'marker' }
    await expect(gateway.writeEvent('gid://shopify/Fulfillment/1', event)).rejects.toBeInstanceOf(TrackingWriteRejected)
    await expect(gateway.writeEvent('gid://shopify/Fulfillment/1', event)).rejects.not.toBeInstanceOf(TrackingWriteRejected)
  })
  it('fails closed when order discovery truncates fulfillment records', async () => {
    const request = vi.fn().mockResolvedValue({ orders: { nodes: [{ fulfillmentsCount: { count: 251, precision: 'EXACT' }, fulfillments: [{ id: 'gid://shopify/Fulfillment/1' }] }], pageInfo: { hasNextPage: false, endCursor: null } } })
    await expect(createTrackingGateway({ request }).discover('2026-09-21T00:00:00Z', null)).rejects.toThrow()
  })
  it.each(['http', 'graphql'])('retries a definite %s throttle rather than holding it as uncertain', async kind => {
    const fetcher = vi.fn()
    if (kind === 'http') fetcher.mockRejectedValueOnce({ statusCode: 429, message: 'sensitive' })
    else fetcher.mockResolvedValueOnce({ errors: [{ extensions: { code: 'THROTTLED' } }] })
    const client = createShopifyAdminClient({ storeDomain: 'test.myshopify.com', adminApiToken: 'private' }, fetcher as never)
    const gateway = createTrackingGateway(client)
    await expect(gateway.writeEvent('gid://shopify/Fulfillment/1', { status: 'DELIVERED', happenedAt: '2026-09-21T10:00:00Z', message: 'marker' })).rejects.toBeInstanceOf(TrackingWriteRejected)
  })
})
