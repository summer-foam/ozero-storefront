import { createServer } from 'node:http'
import { createApp, toNodeListener } from 'h3'
import { bypass } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CustomerAuthError } from '../../../server/utils/shopify/customer-auth'
import { createAccountReviewHandlers } from '../../../server/utils/account-reviews/routes'

const mocks = vi.hoisted(() => ({ session: vi.fn(), origin: vi.fn(), privateResponse: vi.fn() }))
vi.mock('~~/server/utils/shopify/customer-session', () => ({
  requireBoundCustomerSession: mocks.session,
  assertCustomerOrigin: mocks.origin,
  privateCustomerResponse: mocks.privateResponse,
  customerRouteError: (error: unknown) => { throw error },
}))

describe('private account review routes', () => {
  const servers: ReturnType<typeof createServer>[] = []
  const session = { accessToken: 'access', user: { id: 'gid://shopify/Customer/1' } }
  beforeEach(() => { vi.clearAllMocks(); mocks.session.mockResolvedValue(session) })
  afterEach(async () => { for (const server of servers.splice(0)) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())) })

  async function setup(outcome: 'accepted' | 'unknown' = 'accepted') {
    const service = {
      list: vi.fn().mockResolvedValue({ reviews: [], pageInfo: { page: 1, perPage: 20, hasNextPage: false } }),
      eligible: vi.fn().mockResolvedValue({ orderId: 'gid://shopify/Order/1', orderNumber: '#1', products: [] }),
      submit: vi.fn().mockResolvedValue({ requestId: 'review-request-0001', outcome }),
    }
    const handlers = createAccountReviewHandlers(() => service)
    const app = createApp()
    app.use('/reviews', handlers.list)
    app.use('/eligible', handlers.eligible)
    app.use('/submit', handlers.submit)
    const server = createServer(toNodeListener(app)); servers.push(server)
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as { port: number }).port
    const request = (path: string, init?: RequestInit) => fetch(bypass(`http://127.0.0.1:${port}${path}`, init))
    return { service, request }
  }

  it('requires a bound session for listing and eligibility and never uses an untrusted identity', async () => {
    const f = await setup()
    await expect((await f.request('/reviews?page=2')).json()).resolves.toMatchObject({ reviews: [] })
    expect(f.service.list).toHaveBeenCalledWith(session, 2)
    await f.request('/eligible?orderId=gid%3A%2F%2Fshopify%2FOrder%2F1')
    expect(f.service.eligible).toHaveBeenCalledWith(session, 'gid://shopify/Order/1')
    mocks.session.mockRejectedValueOnce(new CustomerAuthError(401, 'Sign in'))
    expect((await f.request('/reviews?email=attacker%40example.com')).status).toBe(401)
    expect(f.service.list).toHaveBeenCalledTimes(1)
  })

  it('requires same-origin JSON, rejects oversized bodies, and returns 202 for uncertainty', async () => {
    const f = await setup('unknown')
    const body = { orderId: 'gid://shopify/Order/1', lineItemId: 'gid://shopify/LineItem/2', rating: 5, title: '', body: 'Warm', requestId: 'review-request-0001' }
    const response = await f.request('/submit', { method: 'POST', headers: { origin: 'https://shop.test', 'content-type': 'application/json' }, body: JSON.stringify(body) })
    expect(response.status).toBe(202)
    expect(f.service.submit).toHaveBeenCalledWith(session, body)
    expect(mocks.origin).toHaveBeenCalledTimes(1)

    const oversized = await f.request('/submit', { method: 'POST', headers: { origin: 'https://shop.test', 'content-type': 'application/json' }, body: JSON.stringify({ body: 'x'.repeat(33_000) }) })
    expect(oversized.status).toBe(413)
    expect(f.service.submit).toHaveBeenCalledTimes(1)
  })
})
