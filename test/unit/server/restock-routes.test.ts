import { createServer } from 'node:http'
import { createApp, toNodeListener } from 'h3'
import { bypass } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CustomerAuthError } from '../../../server/utils/shopify/customer-auth'
import { createRestockHandlers } from '../../../server/utils/restock/routes'
import type { RestockService } from '../../../server/utils/restock/contracts'

const mocks = vi.hoisted(() => ({ session: vi.fn(), origin: vi.fn() }))
vi.mock('~~/server/utils/shopify/customer-session', () => ({
  requireBoundCustomerSession: mocks.session, requireCustomerSession: mocks.session,
  assertCustomerOrigin: mocks.origin, privateCustomerResponse: vi.fn(),
  customerRouteError: (error: unknown) => { throw error },
}))
describe('member-only restock routes', () => {
  const servers: ReturnType<typeof createServer>[] = []
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.session.mockResolvedValue({ user: { id: 'gid://shopify/Customer/1' } })
  })
  afterEach(async () => { for (const server of servers.splice(0)) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())) })
  async function setup() {
    const service = { subscribe: vi.fn(async () => ({ id: 'sub-123' })), cancel: vi.fn(async () => {}), list: vi.fn(async () => []) } as unknown as RestockService
    const handlers = createRestockHandlers(() => ({ service, enabled: true }))
    const app = createApp()
    app.use('/subscribe', handlers.subscribe); app.use('/cancel', handlers.cancel); app.use('/list', handlers.list)
    const server = createServer(toNodeListener(app)); servers.push(server)
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as { port: number }).port
    const post = (body: unknown, path = '/subscribe') => fetch(bypass(`http://127.0.0.1:${port}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost' }, body: JSON.stringify(body) }))
    return { service, post }
  }
  it('derives customer identity from the session and rejects guest requests before writing', async () => {
    const f = await setup()
    mocks.session.mockRejectedValueOnce(new CustomerAuthError(401, 'Sign in'))
    const response = await f.post({ variantId: 'gid://shopify/ProductVariant/1', locale: 'en', country: 'US' })
    expect(response.status).toBe(401); expect(f.service.subscribe).not.toHaveBeenCalled()
  })
  it('accepts only allowed USD country + enabled locale pairs and no client customer or email fields', async () => {
    const f = await setup()
    const valid = { variantId: 'gid://shopify/ProductVariant/1', locale: 'en', country: 'US' }
    expect((await f.post(valid)).status).toBe(200)
    expect(f.service.subscribe).toHaveBeenCalledExactlyOnceWith('gid://shopify/Customer/1', valid)
    expect((await f.post({ ...valid, country: 'JP' })).status).toBe(200)
    for (const body of [{ ...valid, customerId: 'other' }, { ...valid, email: 'other@example.com' }, { ...valid, country: 'CA' }, { ...valid, variantId: '123' }]) expect((await f.post(body)).status).toBe(400)
    expect(f.service.subscribe).toHaveBeenCalledTimes(2)
  })
  it('rejects oversized JSON and invalid origins before business operations', async () => {
    const f = await setup()
    expect((await f.post({ value: 'x'.repeat(5000) })).status).toBe(413)
    mocks.origin.mockImplementationOnce(() => { throw new CustomerAuthError(403, 'Origin') })
    expect((await f.post({})).status).toBe(403)
    expect(f.service.subscribe).not.toHaveBeenCalled()
  })
})
