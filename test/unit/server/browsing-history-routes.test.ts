import { createServer } from 'node:http'
import { createApp, toNodeListener, setResponseHeader, type H3Event } from 'h3'
import { bypass } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { createHistoryHandlers } from '~~/server/utils/browsing-history/routes'

const mocks = vi.hoisted(() => ({ session: vi.fn(), origin: vi.fn() }))
vi.mock('~~/server/utils/shopify/customer-session', () => ({
  requireBoundCustomerSession: mocks.session, assertCustomerOrigin: mocks.origin,
  privateCustomerResponse: (event: H3Event) => setResponseHeader(event, 'Cache-Control', 'private, no-store'),
  customerRouteError: (error: unknown) => { if (error instanceof CustomerAuthError) throw error; throw new CustomerAuthError(502, 'History unavailable') },
}))
const productId = 'gid://shopify/Product/1'
const customerId = 'gid://shopify/Customer/1'
const servers: ReturnType<typeof createServer>[] = []
beforeEach(() => { vi.resetAllMocks(); mocks.session.mockResolvedValue({ user: { id: customerId }, sessionKey: 'one' }) })
afterEach(async () => { for (const server of servers.splice(0)) await new Promise<void>(resolve => server.close(() => resolve())) })

async function setup() {
  const read = vi.fn(async () => ({ entries: [{ productId, visitedAt: 100 }], digest: 'a' }))
  const update = vi.fn(async () => [])
  const products = vi.fn(async () => ({ products: [], unavailableIds: [productId] }))
  const handlers = createHistoryHandlers({ read, update, products })
  const app = createApp().use('/read', handlers.read).use('/write', handlers.write)
  const server = createServer(toNodeListener(app)); servers.push(server)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  return { read, update, products,
    get: (query = '') => fetch(bypass(`${base}/read${query}`)),
    post: (body: unknown, headers = { 'content-type': 'application/json' }) => fetch(bypass(`${base}/write`, { method: 'POST', headers, body: JSON.stringify(body) })),
  }
}
describe('private history routes', () => {
  it('keeps unavailable products removable, uses session identity and private responses', async () => {
    const f = await setup()
    const response = await f.get('?country=JP&language=JA')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({ items: [{ productId, visitedAt: 100, product: null }] })
    expect(f.read).toHaveBeenCalledWith(customerId)
    expect(f.products).toHaveBeenCalledWith([productId], { country: 'JP', language: 'JA' })
  })
  it('rejects anonymous and changed-session requests before touching history', async () => {
    const f = await setup()
    for (const status of [401, 409]) {
      mocks.session.mockRejectedValueOnce(new CustomerAuthError(status, 'Session'))
      expect((await f.get()).status).toBe(status)
    }
    expect(f.read).not.toHaveBeenCalled()
  })
  it('rejects identity injection, large bodies, wrong content type and cross-origin writes', async () => {
    const f = await setup()
    expect((await f.post({ action: 'clear', customerId: 'other' })).status).toBe(400)
    expect((await f.post({ action: 'clear', padding: 'x'.repeat(2500) })).status).toBe(413)
    expect((await f.post({ action: 'clear' }, { 'content-type': 'text/plain' })).status).toBe(415)
    mocks.origin.mockImplementationOnce(() => { throw new CustomerAuthError(403, 'Origin') })
    expect((await f.post({ action: 'clear' })).status).toBe(403)
    expect(f.update).not.toHaveBeenCalled()
  })
  it('mutates only the authenticated account and does not expose upstream errors', async () => {
    const f = await setup()
    expect((await f.post({ action: 'remove', productId })).status).toBe(200)
    expect(f.update).toHaveBeenCalledWith(customerId, { action: 'remove', productId })
    f.read.mockRejectedValueOnce(new Error('secret-token customer-email'))
    const response = await f.get()
    expect(response.status).toBe(502)
    expect(await response.text()).not.toContain('secret-token')
  })
})
