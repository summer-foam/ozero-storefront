import { createServer } from 'node:http'
import { createHash, createHmac } from 'node:crypto'
import { createApp, toNodeListener } from 'h3'
import { bypass } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTrackingWebhookHandlers } from '../../../server/utils/tracking-sync/webhook'

const servers: ReturnType<typeof createServer>[] = []
afterEach(async () => { for (const server of servers.splice(0)) await new Promise<void>(resolve => server.close(() => resolve())) })
async function setup(enabled = true) {
  const enqueueFulfillment = vi.fn(async () => {}), enqueueSignal = vi.fn(async () => {})
  const routes = createTrackingWebhookHandlers(() => ({ enabled, apiKey: 'tracking-key', shopDomain: 'test.myshopify.com', shopSecret: 'shop-secret', enqueueFulfillment, enqueueSignal }))
  const app = createApp(); app.use('/tracking', routes.tracking); app.use('/shopify', routes.shopify)
  const server = createServer(toNodeListener(app)); servers.push(server)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const port = (server.address() as { port: number }).port
  return { enqueueFulfillment, enqueueSignal, post: (body: string, headers: Record<string, string>, path = 'tracking') => fetch(bypass(`http://127.0.0.1:${port}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body })) }
}
const body = '{ "event": "TRACKING_UPDATED", "data": {"number":"TRACK123","carrier":190094,"phone_number":"private"}}'
const sign = (value: string) => createHash('sha256').update(value + '/tracking-key').digest('hex')
const shopSign = (value: string) => createHmac('sha256', 'shop-secret').update(value).digest('base64')
describe('tracking webhook HTTP boundaries', () => {
  it('authenticates exact original bytes and only persists minimal signals', async () => {
    const f = await setup()
    expect((await f.post(body, { sign: sign(body) })).status).toBe(200)
    expect(f.enqueueSignal).toHaveBeenCalledExactlyOnceWith({ number: 'TRACK123', carrier: 190094 })
    expect((await f.post(body, { sign: sign(JSON.stringify(JSON.parse(body))) })).status).toBe(401)
    expect((await f.post(body, {})).status).toBe(401)
  })
  it('never acknowledges a failed durable enqueue or leaks upstream errors', async () => {
    const f = await setup(); f.enqueueSignal.mockRejectedValueOnce(new Error('private-key detail'))
    const result = await f.post(body, { sign: sign(body) })
    expect(result.status).toBe(503); expect(await result.text()).not.toContain('private-key')
  })
  it('rejects malformed and oversized signed requests and disabled integrations', async () => {
    const f = await setup()
    expect((await f.post('{', { sign: sign('{') })).status).toBe(400)
    const big = 'x'.repeat(2_000_001)
    expect((await f.post(big, { sign: sign(big) })).status).toBe(413)
    expect((await (await setup(false)).post(body, { sign: sign(body) })).status).toBe(503)
    expect(f.enqueueSignal).not.toHaveBeenCalled()
  })
  it('verifies Shopify shop/topic/signature and preserves large IDs', async () => {
    const f = await setup(), raw = '{"id":9007199254740993}'
    const headers = { 'x-shopify-shop-domain': 'test.myshopify.com', 'x-shopify-topic': 'fulfillments/create', 'x-shopify-hmac-sha256': shopSign(raw) }
    expect((await f.post(raw, headers, 'shopify')).status).toBe(200)
    expect(f.enqueueFulfillment).toHaveBeenCalledExactlyOnceWith('gid://shopify/Fulfillment/9007199254740993')
    expect((await f.post(raw, { ...headers, 'x-shopify-shop-domain': 'other.myshopify.com' }, 'shopify')).status).toBe(401)
    expect((await f.post(raw, { ...headers, 'x-shopify-topic': 'orders/create' }, 'shopify')).status).toBe(400)
  })
})
