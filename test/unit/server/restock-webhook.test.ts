import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { parsePlunkRestockEvent, parseShopifyRestockEvent, parseResendRestockEvent } from '../../../server/utils/restock/webhook'

const now = Date.parse('2026-09-14T00:00:00Z')
const secret = 'a-long-shopify-signing-secret'
const headers = (raw: Buffer) => ({ signature: createHmac('sha256', secret).update(raw).digest('base64'), shop: 'test.myshopify.com', topic: 'inventory_levels/update', eventId: 'event_1234567890123456' })
describe('restock webhook trust boundary', () => {
  it('authenticates exact bytes and preserves large inventory IDs', () => {
    const raw = Buffer.from('{"inventory_item_id":90071992547409999}')
    expect(parseShopifyRestockEvent(raw, headers(raw), { secret, storeDomain: 'test.myshopify.com', now }).inventoryItemId).toBe('gid://shopify/InventoryItem/90071992547409999')
    expect(() => parseShopifyRestockEvent(Buffer.from('{}'), headers(raw), { secret, storeDomain: 'test.myshopify.com', now })).toThrow()
  })
  it('rejects another shop, unsupported topics and malformed identifiers', () => {
    const raw = Buffer.from('{"inventory_item_id":1}')
    for (const override of [{ shop: 'other.myshopify.com' }, { topic: 'orders/paid' }, { eventId: '' }]) {
      expect(() => parseShopifyRestockEvent(raw, { ...headers(raw), ...override }, { secret, storeDomain: 'test.myshopify.com', now })).toThrow()
    }
    expect(
      parseShopifyRestockEvent(
        raw,
        { ...headers(raw), shop: 'gv1j1n-cf.myshopify.com' },
        { secret, storeDomain: 'ozero-store.myshopify.com', allowedShopDomains: ['gv1j1n-cf.myshopify.com', 'ozero-store.myshopify.com'], now },
      ).inventoryItemId,
    ).toBe('gid://shopify/InventoryItem/1')
  })
  it('validates Resend timestamp and signatures before accepting tagged receipts', () => {
    const key = Buffer.from('a-webhook-secret-long-enough')
    const raw = Buffer.from(JSON.stringify({ type: 'email.delivered', created_at: new Date(now).toISOString(), data: { email_id: 'email_123', tags: { restock_delivery: 'delivery-abc' } } }))
    const timestamp = String(now / 1000), id = 'msg_1234567890123456'
    const signature = 'v1,' + createHmac('sha256', key).update(`${id}.${timestamp}.`).update(raw).digest('base64')
    const input = { id, timestamp, signature }
    expect(parseResendRestockEvent(raw, input, 'whsec_' + key.toString('base64'), now)).toMatchObject({ providerId: 'email_123', deliveryId: 'delivery-abc', receiptType: 'email.delivered' })
    expect(() => parseResendRestockEvent(raw, input, 'whsec_' + key.toString('base64'), now + 301_000)).toThrow()
    expect(() => parseResendRestockEvent(raw, { ...input, signature: 'v1,bad' }, 'whsec_' + key.toString('base64'), now)).toThrow()
  })
  it.each([
    ['email.sent', undefined, 'email.sent'],
    ['email.delivery', undefined, 'email.delivered'],
    ['email.bounce', 'Permanent', 'email.bounced'],
    ['email.bounce', 'Transient', 'email.delivery_delayed'],
    ['email.complaint', undefined, 'email.complained'],
  ])('authenticates and normalizes Plunk %s callbacks', (event, bounceType, receiptType) => {
    const body = { event, emailId: '26733674-18f0-4aaf-b23b-4f51bf89a8c7', sourceType: 'TRANSACTIONAL', occurredAt: new Date(now).toISOString(), ...(bounceType ? { bounceType } : {}) }
    const raw = Buffer.from(JSON.stringify(body))
    const parsed = parsePlunkRestockEvent(raw, 'Bearer a-very-long-random-webhook-secret', 'a-very-long-random-webhook-secret', now)
    expect(parsed).toMatchObject({ topic: 'plunk', providerId: body.emailId, receiptType, receiptAt: now })
    expect(parsePlunkRestockEvent(raw, 'Bearer a-very-long-random-webhook-secret', 'a-very-long-random-webhook-secret', now).id).toBe(parsed.id)
  })
  it('rejects unauthenticated, oversized, non-transactional and unrelated Plunk callbacks', () => {
    const valid = { event: 'email.delivery', emailId: '26733674-18f0-4aaf-b23b-4f51bf89a8c7', sourceType: 'TRANSACTIONAL', occurredAt: new Date(now).toISOString() }
    const raw = Buffer.from(JSON.stringify(valid))
    for (const authorization of [undefined, '', 'Bearer wrong-secret', 'Basic a-very-long-random-webhook-secret']) {
      expect(() => parsePlunkRestockEvent(raw, authorization, 'a-very-long-random-webhook-secret', now)).toThrow()
    }
    expect(() => parsePlunkRestockEvent(Buffer.alloc(256_001), 'Bearer a-very-long-random-webhook-secret', 'a-very-long-random-webhook-secret', now)).toThrow()
    expect(() => parsePlunkRestockEvent(Buffer.from(JSON.stringify({ ...valid, sourceType: 'CAMPAIGN' })), 'Bearer a-very-long-random-webhook-secret', 'a-very-long-random-webhook-secret', now)).toThrow()
    expect(() => parsePlunkRestockEvent(Buffer.from(JSON.stringify({ ...valid, event: 'email.open' })), 'Bearer a-very-long-random-webhook-secret', 'a-very-long-random-webhook-secret', now)).toThrow()
  })
})
