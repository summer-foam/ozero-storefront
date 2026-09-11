import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHmac } from 'node:crypto'
import { createOrderLedger } from '../../../server/utils/account-orders/ledger'
import { createOrderService, parseOrderAction } from '../../../server/utils/account-orders/service'
import { processOrderWebhook, verifyOrderWebhook } from '../../../server/utils/account-orders/webhook'
import type { CustomerOrder } from '../../../types/customer-order'
import type { ShopifyAdminClient } from '../../../server/utils/shopify/admin'

const customerId = 'gid://shopify/Customer/1', orderId = 'gid://shopify/Order/1', lineId = 'gid://shopify/LineItem/1'
const directories: string[] = []
afterEach(async () => { for (const path of directories.splice(0)) await rm(path, { recursive: true, force: true }) })
async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), 'ozero-order-test-')); directories.push(directory)
  const ledger = createOrderLedger(directory, 'x'.repeat(32))
  const order = { id: orderId, customer: { id: customerId }, cancelledAt: null as string | null, displayFinancialStatus: 'PENDING', displayFulfillmentStatus: 'UNFULFILLED', transactions: [] as { kind: string; status: string }[], returns: { nodes: [] as { id: string; status: string }[], pageInfo: { hasNextPage: false } }, fulfillments: [], fulfillmentsCount: { count: 0, precision: 'EXACT' }, fulfillmentOrders: { nodes: [{ status: 'OPEN', requestStatus: 'UNSUBMITTED', fulfillmentHolds: [], assignedLocation: { location: { fulfillmentService: null } } }], pageInfo: { hasNextPage: false } }, shippingAddress: { countryCodeV2: 'US', provinceCode: 'CA', zip: '94043' }, lineItems: { nodes: [{ id: lineId, refundableQuantity: 2 }], pageInfo: { hasNextPage: false } }, refunds: [] as { id: string; note: string; transactions: { nodes: { kind: string; status: string }[]; pageInfo: { hasNextPage: boolean } } }[] }
  const readCustomer = vi.fn(async () => ({ id: orderId, lines: [{ id: lineId, refundableQuantity: 2 }], returns: [], fulfillments: [{ id: 'gid://shopify/Fulfillment/1', status: 'SUCCESS' }], actions: Object.fromEntries(['cancel', 'return', 'refund', 'exchange', 'confirm_receipt', 'change_address'].map(action => [action, { eligible: true }])) }) as unknown as CustomerOrder)
  const mutation = vi.fn(async (_query: string, _variables: Record<string, unknown>) => { order.cancelledAt = '2026-09-10'; return { orderCancel: { job: { id: 'job1', done: true }, orderCancelUserErrors: [] } } })
  const request = vi.fn(async (query: string, variables: Record<string, unknown> = {}): Promise<unknown> => query.includes('query AccountAdminOrder') ? { order: structuredClone(order) } : mutation(query, variables))
  const admin = { request } as ShopifyAdminClient
  const nativeReturn = vi.fn(async () => 'gid://shopify/Return/1')
  const service = createOrderService({ ledger, admin, manualVerified: true, readCustomer, nativeReturn })
  return { directory, ledger, order, request, mutation, admin, service, nativeReturn, readCustomer }
}
describe('durable order operations', () => {
  it('rejects invalid quantities, duplicate lines, unsupported actions and raw totals', () => {
    expect(() => parseOrderAction({ action: 'refund', requestId: 'request_123456789', lines: [{ lineItemId: lineId, quantity: -1 }] })).toThrow()
    expect(() => parseOrderAction({ action: 'refund', requestId: 'request_123456789', lines: [{ lineItemId: lineId, quantity: 1 }, { lineItemId: lineId, quantity: 1 }] })).toThrow()
    expect(parseOrderAction({ action: 'refund', requestId: 'request_123456789', lines: [{ lineItemId: lineId, quantity: 1 }], amount: 100000 })).not.toHaveProperty('amount')
  })
  it('deduplicates simultaneous intents and persists encrypted results across restart', async () => {
    const f = await fixture(), input = { action: 'cancel', requestId: 'request_123456789' }
    const result = await Promise.all([f.service.submit(customerId, orderId, input), f.service.submit(customerId, orderId, input)])
    expect(result.map(item => item.status)).toEqual(['completed', 'completed']); expect(f.mutation).toHaveBeenCalledTimes(1)
    const restarted = createOrderLedger(f.directory, 'x'.repeat(32))
    expect((await restarted.read(input.requestId))?.status).toBe('completed')
    const file = (await readdir(f.directory)).find(name => name.endsWith('.json'))!
    expect(await readFile(join(f.directory, file), 'utf8')).not.toContain(customerId)
  })
  it('rejects customer/order/request re-binding', async () => {
    const f = await fixture(), input = { action: 'refund', requestId: 'request_123456789', lines: [{ lineItemId: lineId, quantity: 1 }] }
    await f.service.submit(customerId, orderId, input)
    await expect(f.service.submit('gid://shopify/Customer/2', orderId, input)).rejects.toThrow('already in use')
    await expect(f.service.submit(customerId, orderId, { ...input, lines: [{ lineItemId: lineId, quantity: 2 }] })).rejects.toThrow('already in use')
    expect(f.mutation).not.toHaveBeenCalled()
  })
  it('serializes global request ID reservation even across different orders', async () => {
    const f = await fixture(), input = { action: 'refund', requestId: 'request_123456789', lines: [{ lineItemId: lineId, quantity: 1 }] }
    const results = await Promise.allSettled([f.service.submit(customerId, orderId, input), f.service.submit(customerId, 'gid://shopify/Order/2', input)])
    expect(results.map(item => item.status)).toEqual(['fulfilled', 'rejected'])
    expect((await f.ledger.read(input.requestId))?.orderId).toBe(orderId)
    expect(f.mutation).not.toHaveBeenCalled()
  })
  it('requires merchant review for paid and authorized cancellations', async () => {
    for (const status of ['PAID', 'AUTHORIZED']) {
      const f = await fixture(); f.order.displayFinancialStatus = status
      expect((await f.service.submit(customerId, orderId, { action: 'cancel', requestId: 'request_123456789' })).status).toBe('pending')
      expect(f.mutation).not.toHaveBeenCalled()
    }
  })
  it('rechecks ownership and warehouse state immediately before a write', async () => {
    const f = await fixture(); let count = 0
    f.request.mockImplementation(async query => {
      if (query.startsWith('query')) { count++; if (count === 2) f.order.customer.id = 'gid://shopify/Customer/2'; return { order: structuredClone(f.order) } }
      return f.mutation(query, {})
    })
    expect((await f.service.submit(customerId, orderId, { action: 'cancel', requestId: 'request_123456789' })).status).toBe('uncertain')
    expect(f.mutation).not.toHaveBeenCalled()
  })
  it('does not replay unknown mutations even under a different request ID', async () => {
    const f = await fixture(); f.mutation.mockRejectedValue(new Error('timeout'))
    const input = { action: 'cancel', requestId: 'request_123456789' }
    expect((await f.service.submit(customerId, orderId, input)).status).toBe('uncertain')
    expect((await f.service.submit(customerId, orderId, input)).status).toBe('uncertain')
    await expect(f.service.submit(customerId, orderId, { ...input, requestId: 'another_123456789' })).rejects.toThrow('existing order request')
    expect(f.mutation).toHaveBeenCalledTimes(1)
    f.order.cancelledAt = '2026-09-10'
    expect((await f.service.submit(customerId, orderId, input)).status).toBe('completed')
  })
  it('submits native returns for review and records receipts without any Admin mutation', async () => {
    const f = await fixture()
    const returned = await f.service.submit(customerId, orderId, { action: 'return', requestId: 'request_123456789', lines: [{ lineItemId: lineId, quantity: 1 }] })
    expect(returned.status).toBe('pending'); expect(returned.nativeReturnId).toBe('gid://shopify/Return/1')
    const receipt = await f.service.submit(customerId, orderId, { action: 'confirm_receipt', requestId: 'receipt_123456789', fulfillmentId: 'gid://shopify/Fulfillment/1' })
    expect(receipt.status).toBe('completed'); expect(f.mutation).not.toHaveBeenCalled()
  })
  it('calculates partial refunds on the server and waits for successful Shopify transactions', async () => {
    const f = await fixture(); f.order.displayFinancialStatus = 'PAID'
    const input = { action: 'refund', requestId: 'request_123456789', lines: [{ lineItemId: lineId, quantity: 1 }], amount: '99999' }
    await f.service.submit(customerId, orderId, input)
    f.request.mockImplementation(async (query, variables = {}) => {
      if (query.includes('AccountAdminOrder')) return { order: structuredClone(f.order) }
      if (query.includes('AccountSuggestedRefund')) return { order: { customer: { id: customerId }, suggestedRefund: { amountSet: { presentmentMoney: { amount: '12.34', currencyCode: 'USD' } }, maximumRefundableSet: { presentmentMoney: { amount: '24.68', currencyCode: 'USD' } }, suggestedTransactions: [{ kind: 'REFUND', gateway: 'shopify_payments', parentTransaction: { id: 'tx1' }, amountSet: { presentmentMoney: { amount: '12.34', currencyCode: 'USD' } }, maximumRefundableSet: { presentmentMoney: { amount: '24.68', currencyCode: 'USD' } } }] } } }
      await f.mutation(query, variables)
      f.order.refunds.push({ id: 'refund1', note: 'OZERO request request_123456789', transactions: { nodes: [{ kind: 'REFUND', status: 'PENDING' }], pageInfo: { hasNextPage: false } } })
      return { refundCreate: { refund: { id: 'refund1' }, userErrors: [] } }
    })
    expect((await f.service.decide(input.requestId, { decision: 'approve' }, f.admin)).status).toBe('uncertain')
    const variables = f.mutation.mock.calls[0]![1] as { input: { transactions: { amount: string }[] } }
    expect(variables.input.transactions[0]!.amount).toBe('12.34')
    f.order.refunds[0]!.transactions.nodes[0]!.status = 'SUCCESS'
    expect((await f.service.decide(input.requestId, { decision: 'reconcile' }, f.admin)).status).toBe('completed')
    expect(f.mutation).toHaveBeenCalledTimes(1)
  })
  it('tracks native return approval separately from completed processing', async () => {
    const f = await fixture(), id = 'request_123456789'
    await f.service.submit(customerId, orderId, { action: 'return', requestId: id, lines: [{ lineItemId: lineId, quantity: 1 }] })
    f.order.returns.nodes.push({ id: 'gid://shopify/Return/1', status: 'REQUESTED' })
    f.mutation.mockImplementation(async () => { f.order.returns.nodes[0]!.status = 'OPEN'; return { returnApproveRequest: { return: { id: 'gid://shopify/Return/1' }, userErrors: [] } } as never })
    expect((await f.service.decide(id, { decision: 'approve' }, f.admin)).status).toBe('approved')
    expect((await f.service.decide(id, { decision: 'approve' }, f.admin)).status).toBe('approved')
    expect(f.mutation).toHaveBeenCalledTimes(1)
    f.order.returns.nodes[0]!.status = 'CLOSED'
    expect((await f.service.decide(id, { decision: 'reconcile' }, f.admin)).status).toBe('completed')
  })
  it('creates reviewed exchanges only with available inventory and waits for native processing', async () => {
    const f = await fixture(), id = 'request_123456789'
    Object.assign(f.order, { displayFulfillmentStatus: 'FULFILLED', fulfillmentsCount: { count: 1, precision: 'EXACT' }, fulfillments: [{ id: 'gid://shopify/Fulfillment/1', status: 'SUCCESS', fulfillmentLineItems: { nodes: [{ id: 'gid://shopify/FulfillmentLineItem/1', quantity: 2, lineItem: { id: lineId } }], pageInfo: { hasNextPage: false } } }] })
    await f.service.submit(customerId, orderId, { action: 'exchange', requestId: id, lines: [{ lineItemId: lineId, quantity: 1, exchangeVariantId: 'gid://shopify/ProductVariant/2' }] })
    f.request.mockImplementation(async (query, variables = {}) => {
      if (query.includes('AccountAdminOrder')) return { order: structuredClone(f.order) }
      if (query.includes('AccountExchangeVariants')) return { nodes: [{ id: 'gid://shopify/ProductVariant/2', inventoryQuantity: 3, inventoryPolicy: 'DENY', price: '12.34', product: { status: 'ACTIVE' } }] }
      await f.mutation(query, variables)
      f.order.returns.nodes.push({ id: 'gid://shopify/Return/2', status: 'OPEN' })
      return { returnCreate: { return: { id: 'gid://shopify/Return/2' }, userErrors: [] } }
    })
    expect((await f.service.decide(id, { decision: 'approve' }, f.admin)).status).toBe('approved')
    const input = f.mutation.mock.calls[0]![1].input as { exchangeLineItems: { variantId: string }[] }
    expect(input.exchangeLineItems[0]!.variantId).toBe('gid://shopify/ProductVariant/2')
  })
  it('reconciles region-changing address approvals after the native order address matches', async () => {
    const f = await fixture(), id = 'request_123456789'
    const address = { firstName: 'Test', lastName: 'Customer', address1: 'Main street', city: 'Toronto', countryCode: 'CA', provinceCode: 'ON', zip: 'M5V 1A1' }
    await f.service.submit(customerId, orderId, { action: 'change_address', requestId: id, shippingAddress: address })
    expect((await f.service.decide(id, { decision: 'approve' }, f.admin)).status).toBe('approved')
    expect(f.mutation).not.toHaveBeenCalled()
    Object.assign(f.order.shippingAddress, address, { countryCodeV2: 'CA' })
    expect((await f.service.decide(id, { decision: 'reconcile' }, f.admin)).status).toBe('completed')
  })
  it('never marks paid cancellation complete until Shopify confirms payment reversal', async () => {
    const f = await fixture(), id = 'request_123456789'; f.order.displayFinancialStatus = 'PAID'
    await f.service.submit(customerId, orderId, { action: 'cancel', requestId: id })
    expect((await f.service.decide(id, { decision: 'approve' }, f.admin)).status).toBe('uncertain')
    expect(f.mutation.mock.calls[0]![1]).toMatchObject({ refundMethod: { originalPaymentMethodsRefund: true } })
    f.order.displayFinancialStatus = 'REFUNDED'
    expect((await f.service.decide(id, { decision: 'reconcile' }, f.admin)).status).toBe('completed')
  })
  it('persists a newly paid cancellation requirement from the final read before mutation', async () => {
    const f = await fixture(), id = 'request_123456789'; f.order.displayFinancialStatus = 'PAID'
    await f.service.submit(customerId, orderId, { action: 'cancel', requestId: id })
    f.order.displayFinancialStatus = 'PENDING'
    let reads = 0
    f.request.mockImplementation(async (query, variables = {}) => {
      if (query.includes('AccountAdminOrder')) {
        if (++reads === 3) f.order.displayFinancialStatus = 'PAID'
        return { order: structuredClone(f.order) }
      }
      expect((await f.ledger.read(id))?.requiresRefund).toBe(true)
      return f.mutation(query, variables)
    })
    expect((await f.service.decide(id, { decision: 'approve' }, f.admin)).status).toBe('uncertain')
    expect((await f.ledger.read(id))?.requiresRefund).toBe(true)
    expect(f.mutation).toHaveBeenCalledTimes(1)
  })
})
describe('signed order webhook reconciliation', () => {
  it('handles nested Return order IDs and Return-only update signals without rounding large IDs', async () => {
    const f = await fixture(), reconcile = vi.fn(async () => {})
    await processOrderWebhook({ directory: f.directory, eventId: 'webhook_123456789', topic: 'returns/approve', raw: Buffer.from('{"order":{"id":820982911946154508}}'), reconcile })
    expect(reconcile).toHaveBeenCalledWith('gid://shopify/Order/820982911946154508')
    const resolveReturnOrder = vi.fn(async () => orderId)
    await processOrderWebhook({ directory: f.directory, eventId: 'webhook_234567890', topic: 'returns/update', raw: Buffer.from('{"admin_graphql_api_id":"gid://shopify/Return/1"}'), reconcile, resolveReturnOrder })
    expect(resolveReturnOrder).toHaveBeenCalledWith('gid://shopify/Return/1')
    expect(reconcile).toHaveBeenCalledWith(orderId)
  })
  it('verifies exact raw bytes, durably deduplicates, and never trusts payload status', async () => {
    const f = await fixture(), raw = Buffer.from('{"id":1,"financial_status":"refunded"}'), secret = 'secret'
    const signature = createHmac('sha256', secret).update(raw).digest('base64')
    expect(() => verifyOrderWebhook(raw, signature, secret)).not.toThrow()
    expect(() => verifyOrderWebhook(Buffer.concat([raw, Buffer.from(' ')]), signature, secret)).toThrow()
    const reconcile = vi.fn(async () => {})
    const input = { directory: f.directory, eventId: 'webhook_123456789', topic: 'orders/updated', raw, reconcile }
    await processOrderWebhook(input); await processOrderWebhook(input)
    expect(reconcile).toHaveBeenCalledExactlyOnceWith(orderId)
  })
})
