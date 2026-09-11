import { describe, expect, it, vi } from 'vitest'
import { createMerchantRequestsController } from '../../../composables/useMerchantRequests'
import type { OrderRequest } from '../../../types/customer-order'

const request = (status: OrderRequest['status'] = 'pending'): OrderRequest => ({ id: 'request-1', orderId: 'gid://shopify/Order/1', action: 'refund', status, payload: { action: 'refund', requestId: 'request-1', reason: 'Damaged' }, createdAt: '2026-09-10T00:00:00Z', updatedAt: '2026-09-10T00:00:00Z' })

describe('merchant request controller', () => {
  it('appends paginated requests and keeps the merchant context after a decision', async () => {
    const first = { ...request(), merchantContext: { customerId: 'gid://shopify/Customer/3', orderNumber: '#1001', paymentStatus: 'PAID', fulfillmentStatus: 'FULFILLED', total: 20, currency: 'USD' } }
    const fetcher = vi.fn().mockResolvedValueOnce({ requests: [first], pageInfo: { hasNextPage: true, endCursor: 'request-1' } })
      .mockResolvedValueOnce({ requests: [{ ...request(), id: 'request-2' }], pageInfo: { hasNextPage: false, endCursor: null } })
      .mockResolvedValueOnce(request('approved'))
    const controller = createMerchantRequestsController(async () => 'token', fetcher as unknown as typeof $fetch)
    await controller.load(); await controller.loadMore()
    expect(controller.requests.value).toHaveLength(2)
    expect(fetcher.mock.calls[1]?.[0]).toBe('/api/shopify/merchant/requests?after=request-1')
    await controller.decide('request-1', { decision: 'approve' })
    expect(controller.requests.value[0]?.merchantContext?.orderNumber).toBe('#1001')
  })
  it('obtains a fresh App Bridge token for every request and never fetches third parties', async () => {
    const token = vi.fn().mockResolvedValueOnce('first-token').mockResolvedValueOnce('second-token')
    const fetcher = vi.fn().mockResolvedValue({ requests: [request()] })
    const controller = createMerchantRequestsController(token, fetcher as unknown as typeof $fetch)
    await controller.load(); await controller.load()
    expect(token).toHaveBeenCalledTimes(2)
    expect(fetcher.mock.calls[0]).toMatchObject(['/api/shopify/merchant/requests', { headers: { Authorization: 'Bearer first-token' }, retry: 0 }])
    expect(fetcher.mock.calls[1]?.[1]?.headers.Authorization).toBe('Bearer second-token')
    expect(controller.requests.value).toHaveLength(1)
  })
  it('removes previously loaded customer data when staff authentication expires', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce({ requests: [request()] }).mockRejectedValueOnce({ statusCode: 401, message: 'private token error' })
    const controller = createMerchantRequestsController(async () => 'token', fetcher as unknown as typeof $fetch)
    await controller.load(); await controller.load()
    expect(controller.requests.value).toEqual([]); expect(controller.requiresReopen.value).toBe(true)
    expect(controller.error.value).not.toContain('private token error')
  })
  it('never approves an uncertain request, but permits a read-only reconciliation', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce({ requests: [request('uncertain')] }).mockResolvedValueOnce(request('completed'))
    const controller = createMerchantRequestsController(async () => 'token', fetcher as unknown as typeof $fetch)
    await controller.load()
    expect(await controller.decide('request-1', { decision: 'approve' })).toBe(false)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(await controller.decide('request-1', { decision: 'reconcile' })).toBe(true)
    expect(fetcher.mock.calls[1]?.[1]?.body).toEqual({ decision: 'reconcile' })
  })
  it('locks a lost decision response against blind replay until reconciliation', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce({ requests: [request()] }).mockRejectedValueOnce(new Error('network lost'))
    const controller = createMerchantRequestsController(async () => 'token', fetcher as unknown as typeof $fetch)
    await controller.load()
    expect(await controller.decide('request-1', { decision: 'approve' })).toBe(false)
    expect(controller.needsReconciliation('request-1')).toBe(true)
    expect(await controller.decide('request-1', { decision: 'approve' })).toBe(false)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('blocks concurrent decisions and never treats a response for another request as success', async () => {
    let finish!: (value: unknown) => void
    const fetcher = vi.fn().mockResolvedValueOnce({ requests: [request()] }).mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    const controller = createMerchantRequestsController(async () => 'token', fetcher as unknown as typeof $fetch)
    await controller.load(); const pending = controller.decide('request-1', { decision: 'approve' })
    await Promise.resolve()
    expect(await controller.decide('request-1', { decision: 'approve' })).toBe(false)
    finish({ ...request('completed'), id: 'other-request' })
    expect(await pending).toBe(false)
    expect(controller.needsReconciliation('request-1')).toBe(true)
  })
})
