import { createHash } from 'node:crypto'
import type { CustomerOrder, OrderActionInput, MerchantOrderDecision } from '~~/types/customer-order'
import type { ShopifyAdminClient } from '../shopify/admin'
import { CustomerAuthError } from '../shopify/customer-auth'
import { automaticAddressChange, automaticCancellation, assertOrderOwner, type AdminOrderState } from './eligibility'
import { orderLock, type OrderLedger, type OrderRecord } from './ledger'
import * as gql from './graphql'

interface AdminOrder extends AdminOrderState {
  name: string
  totalPriceSet: { presentmentMoney: { amount: string; currencyCode: string } }
  fulfillmentsCount: { count: number; precision: string } | null
  shippingAddress: (NonNullable<AdminOrderState['shippingAddress']> & Record<string, string | null>) | null
  lineItems: { nodes: { id: string; refundableQuantity: number }[]; pageInfo: { hasNextPage: boolean } }
  fulfillments: { id: string; status: string; fulfillmentLineItems: { nodes: { id: string; quantity: number; lineItem: { id: string } }[]; pageInfo: { hasNextPage: boolean } } }[]
  returns: { nodes: { id: string; status: string; returnLineItems: { nodes: { quantity: number; fulfillmentLineItem?: { lineItem: { id: string } } }[]; pageInfo: { hasNextPage: boolean } }; exchangeLineItems: { nodes: { id: string; quantity: number; variantId: string }[]; pageInfo: { hasNextPage: boolean } } }[]; pageInfo: { hasNextPage: boolean } }
  refunds: { id: string; note: string | null; transactions: { nodes: { status: string; kind: string }[]; pageInfo: { hasNextPage: boolean } } }[]
}
export function parseOrderAction(value: unknown): OrderActionInput {
  if (!value || typeof value !== 'object') throw new CustomerAuthError(400, 'Invalid order action.')
  const body = value as Record<string, unknown>
  if (!['cancel', 'change_address', 'return', 'refund', 'exchange', 'confirm_receipt'].includes(String(body.action)) || typeof body.requestId !== 'string' || !/^[A-Za-z0-9_-]{16,100}$/.test(body.requestId)) throw new CustomerAuthError(400, 'Invalid order action or request ID.')
  const input: OrderActionInput = { action: body.action as OrderActionInput['action'], requestId: body.requestId }
  if (body.reason !== undefined) { if (typeof body.reason !== 'string' || body.reason.trim().length > 250) throw new CustomerAuthError(400, 'Use a reason of up to 250 characters.'); input.reason = body.reason.trim() }
  if (['return', 'refund', 'exchange'].includes(input.action)) {
    if (!Array.isArray(body.lines) || !body.lines.length || body.lines.length > 100) throw new CustomerAuthError(400, 'Select items and quantities.')
    const seen = new Set<string>()
    input.lines = body.lines.map((line: unknown) => {
      const item = line as Record<string, unknown>
      if (!item || typeof item.lineItemId !== 'string' || !/^gid:\/\/shopify\/LineItem\/\d+$/.test(item.lineItemId) || seen.has(item.lineItemId) || !Number.isSafeInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 1000) throw new CustomerAuthError(400, 'Invalid or duplicate order item.')
      seen.add(item.lineItemId)
      const result = { lineItemId: item.lineItemId, quantity: Number(item.quantity), exchangeVariantId: undefined as string | undefined }
      if (input.action === 'exchange') {
        if (typeof item.exchangeVariantId !== 'string' || !/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(item.exchangeVariantId)) throw new CustomerAuthError(400, 'Select an exchange variant.')
        result.exchangeVariantId = item.exchangeVariantId
      }
      return result
    })
  }
  if (input.action === 'confirm_receipt') {
    if (typeof body.fulfillmentId !== 'string' || !/^gid:\/\/shopify\/Fulfillment\/\d+$/.test(body.fulfillmentId)) throw new CustomerAuthError(400, 'Select a parcel.')
    input.fulfillmentId = body.fulfillmentId
  }
  if (input.action === 'change_address') {
    if (!body.shippingAddress || typeof body.shippingAddress !== 'object') throw new CustomerAuthError(400, 'Enter the shipping address.')
    const address = body.shippingAddress as Record<string, unknown>, clean: Record<string, string> = {}
    for (const key of ['firstName', 'lastName', 'company', 'address1', 'address2', 'city', 'provinceCode', 'countryCode', 'zip', 'phone']) {
      if (address[key] !== undefined && (typeof address[key] !== 'string' || String(address[key]).length > 200 || /[\r\n]/.test(String(address[key])) || String(address[key]).includes(String.fromCharCode(0)))) throw new CustomerAuthError(400, 'Invalid address field.')
      clean[key] = String(address[key] || '').trim()
    }
    if (!clean.address1 || !clean.city || !/^[A-Z]{2}$/.test(clean.countryCode!)) throw new CustomerAuthError(400, 'Enter a complete shipping address.')
    input.shippingAddress = { ...clean, isDefault: false } as unknown as NonNullable<OrderActionInput['shippingAddress']>
  }
  return input
}
const marker = (record: OrderRecord) => `OZERO request ${record.id}`
const refundScale = BigInt('1000000'), zero = BigInt('0')
function needsPaymentReversal(state: AdminOrderState) {
  return !['PENDING', 'VOIDED', 'EXPIRED'].includes(state.displayFinancialStatus || '') || !state.transactions || state.transactions.length >= 100
    || state.transactions.some(tx => !['FAILURE', 'ERROR'].includes(tx.status) && tx.kind !== 'VOID')
}
function assertLines(order: AdminOrder, input: OrderActionInput) {
  if (order.lineItems.pageInfo.hasNextPage || order.returns.pageInfo.hasNextPage || order.returns.nodes.some(item => !['CLOSED', 'CANCELED', 'DECLINED'].includes(item.status))) throw new CustomerAuthError(409, 'Resolve existing returns in Shopify before processing this request.')
  for (const line of input.lines || []) {
    if (!order.lineItems.nodes.some(item => item.id === line.lineItemId && item.refundableQuantity >= line.quantity)) throw new CustomerAuthError(409, 'The requested quantity is no longer available.')
  }
}
export function createOrderService(deps: { ledger: OrderLedger; admin: ShopifyAdminClient; manualVerified: boolean; readCustomer: (customerId: string, orderId: string) => Promise<CustomerOrder>; nativeReturn: (orderId: string, input: OrderActionInput) => Promise<string>; now?: () => Date }) {
  const now = () => (deps.now?.() || new Date()).toISOString()
  async function owned(client: ShopifyAdminClient, customerId: string, orderId: string) {
    const { order } = await client.request<{ order: AdminOrder | null }>(gql.ADMIN_ORDER_QUERY, { id: orderId })
    assertOrderOwner(order, customerId)
    return order as AdminOrder
  }
  async function save(record: OrderRecord, status: OrderRecord['status'], message: string) {
    record.status = status; record.message = message; record.updatedAt = now()
    await deps.ledger.write(record)
    return record
  }
  async function checkedMutation(client: ShopifyAdminClient, record: OrderRecord, query: string, variables: Record<string, unknown>) {
    // Each mutation repeats ownership even when a preceding calculation succeeded.
    const current = await owned(client, record.customerId, record.orderId)
    if (query === gql.CANCEL_ORDER_MUTATION && !record.merchantApproved && !automaticCancellation(current, deps.manualVerified)) throw new CustomerAuthError(409, 'Cancellation now requires merchant review.')
    if (query === gql.CANCEL_ORDER_MUTATION) {
      // Payment may have completed since approval/calculation. Persist this final
      // observation before dispatch so a timeout/restart cannot forget the refund.
      record.requiresRefund = record.requiresRefund || needsPaymentReversal(current)
      await deps.ledger.write(record)
    }
    if (query === gql.UPDATE_ORDER_MUTATION && !automaticAddressChange(current, record.payload.shippingAddress!, deps.manualVerified)) throw new CustomerAuthError(409, 'Shipping address now requires native Shopify review.')
    if (query === gql.REFUND_MUTATION || query === gql.CREATE_EXCHANGE_MUTATION) assertLines(current, record.payload)
    const result = await client.request<Record<string, { userErrors?: unknown[]; orderCancelUserErrors?: unknown[]; [key: string]: unknown }>>(query, variables)
    const payload = Object.values(result)[0]
    if (!payload) throw new Error('Missing mutation response')
    if (payload.userErrors?.length || payload.orderCancelUserErrors?.length) throw new CustomerAuthError(422, 'Shopify rejected this operation. Review the current order in Shopify.')
    return payload
  }
  async function reconcile(record: OrderRecord, client: ShopifyAdminClient) {
    const order = await owned(client, record.customerId, record.orderId)
    if (!['executing', 'uncertain', 'approved'].includes(record.status) && !(record.status === 'pending' && (record.nativeReturnId || record.action === 'change_address'))) return record
    if (record.action === 'cancel' && order.cancelledAt && (!(record.requiresRefund || needsPaymentReversal(order)) || ['REFUNDED', 'VOIDED', 'EXPIRED'].includes(order.displayFinancialStatus || ''))) return save(record, 'completed', 'Shopify confirmed the cancellation and any required payment reversal.')
    if (record.action === 'change_address') {
      const target = record.payload.shippingAddress!, current = order.shippingAddress
      const mapping: Record<string, string> = { countryCode: 'countryCodeV2', phone: 'phone' }
      if (current && Object.entries(target).filter(([key]) => key !== 'isDefault').every(([key, value]) => String(current[mapping[key] || key] || '') === String(value || ''))) return save(record, 'completed', 'Shopify confirmed the new shipping address.')
    }
    if (record.action === 'refund') {
      const refund = order.refunds.find(item => item.id === record.nativeRefundId || item.note === marker(record))
      if (refund && !refund.transactions.pageInfo.hasNextPage && refund.transactions.nodes.length && refund.transactions.nodes.every(tx => tx.kind === 'REFUND' && tx.status === 'SUCCESS')) { record.nativeRefundId = refund.id; return save(record, 'completed', 'Shopify confirmed the refund.') }
    }
    if (record.nativeReturnId) {
      const returned = order.returns.nodes.find(item => item.id === record.nativeReturnId)
      if (returned?.status === 'DECLINED') return save(record, 'rejected', 'Shopify confirmed the return was declined.')
      if (returned?.status === 'CLOSED') return save(record, 'completed', 'Shopify closed this return. See the order refunds and parcels for payment and delivery status.')
      if (returned?.status === 'OPEN') return save(record, 'approved', record.action === 'exchange' ? 'Exchange created in Shopify; merchant must receive and process the return before releasing replacements.' : 'Return approved in Shopify. Refund and receipt processing remain with the merchant.')
      if (returned?.status === 'REQUESTED' && !record.decisionReason) return save(record, 'pending', 'Return submitted to Shopify for merchant review.')
    }
    if (['pending', 'approved'].includes(record.status)) return record
    return save(record, 'uncertain', 'Shopify outcome is not yet confirmed. Do not submit this operation again; the merchant must reconcile it.')
  }
  async function perform(record: OrderRecord, client: ShopifyAdminClient, merchant: boolean) {
    const state = await owned(client, record.customerId, record.orderId)
    if (record.action === 'cancel' && (!merchant && !automaticCancellation(state, deps.manualVerified))) return save(record, 'pending', 'Cancellation requires merchant review.')
    if (record.action === 'change_address' && !automaticAddressChange(state, record.payload.shippingAddress!, deps.manualVerified)) {
      // A plain orderUpdate cannot recompute tax or shipping, even after approval.
      return save(record, merchant ? 'approved' : 'pending', 'Merchant must review warehouse locks and tax/shipping changes in the native Shopify order editor, then reconcile this request.')
    }
    if (state.cancelledAt) throw new CustomerAuthError(409, 'The order has already been cancelled.')
    if (record.action === 'refund' || record.action === 'exchange') assertLines(state, record.payload)
    let variables: Record<string, unknown> = {}, query = ''
    if (record.action === 'cancel') {
      record.requiresRefund = merchant && needsPaymentReversal(state)
      query = gql.CANCEL_ORDER_MUTATION; variables = { id: record.orderId, refundMethod: merchant ? { originalPaymentMethodsRefund: true } : null, note: marker(record) }
    }
    if (record.action === 'change_address') {
      const { countryCode, provinceCode, isDefault: _isDefault, ...address } = record.payload.shippingAddress!
      query = gql.UPDATE_ORDER_MUTATION; variables = { input: { id: record.orderId, shippingAddress: { ...address, countryCode, provinceCode } } }
    }
    if (record.action === 'return') {
      if (!record.nativeReturnId || !state.returns.nodes.some(item => item.id === record.nativeReturnId && item.status === 'REQUESTED')) throw new CustomerAuthError(409, 'No pending Shopify return request exists.')
      query = gql.APPROVE_RETURN_MUTATION; variables = { id: record.nativeReturnId }
    }
    if (record.action === 'refund') {
      const lines = record.payload.lines!.map(line => ({ lineItemId: line.lineItemId, quantity: line.quantity, restockType: 'NO_RESTOCK' }))
      type Money = { amount: string; currencyCode: string }
      const result = await client.request<{ order: { customer: { id: string }; suggestedRefund: { amountSet: { presentmentMoney: Money }; maximumRefundableSet: { presentmentMoney: Money }; suggestedTransactions: { kind: string; gateway: string; parentTransaction: { id: string } | null; amountSet: { presentmentMoney: Money }; maximumRefundableSet: { presentmentMoney: Money } | null }[] } | null } | null }>(gql.SUGGEST_REFUND_QUERY, { id: record.orderId, lines })
      if (result.order?.customer.id !== record.customerId) throw new CustomerAuthError(404, 'Order not found.')
      const suggestion = result.order.suggestedRefund
      if (!suggestion || !suggestion.suggestedTransactions.length) throw new CustomerAuthError(409, 'No refundable payment is available.')
      const currency = suggestion.amountSet.presentmentMoney.currencyCode
      const units = (money: Money) => {
        if (money.currencyCode !== currency || !/^\d+(\.\d{1,6})?$/.test(money.amount)) throw new CustomerAuthError(409, 'Unsupported refund calculation.')
        const [whole, fraction = ''] = money.amount.split('.')
        return BigInt(whole!) * refundScale + BigInt(fraction.padEnd(6, '0'))
      }
      const total = units(suggestion.amountSet.presentmentMoney)
      if (total <= zero || total > units(suggestion.maximumRefundableSet.presentmentMoney)) throw new CustomerAuthError(409, 'Refund is no longer available.')
      let allocated = zero
      const transactions = suggestion.suggestedTransactions.map(tx => {
        const amount = units(tx.amountSet.presentmentMoney)
        if (tx.kind !== 'REFUND' || !tx.parentTransaction || !tx.gateway || !tx.maximumRefundableSet || amount <= zero || amount > units(tx.maximumRefundableSet.presentmentMoney)) throw new CustomerAuthError(409, 'Refund requires native Shopify payment review.')
        allocated += amount
        return { orderId: record.orderId, parentId: tx.parentTransaction.id, gateway: tx.gateway, kind: 'REFUND', amount: tx.amountSet.presentmentMoney.amount }
      })
      if (allocated !== total) throw new CustomerAuthError(409, 'Refund allocation could not be verified.')
      query = gql.REFUND_MUTATION; variables = { input: { orderId: record.orderId, currency, refundLineItems: lines, transactions, note: marker(record), notify: true, allowOverRefunding: false } }
    }
    if (record.action === 'exchange') {
      const lines = record.payload.lines!, ids = [...new Set(lines.map(line => line.exchangeVariantId!))]
      const variants = await client.request<{ nodes: ({ id: string; inventoryQuantity: number | null; inventoryPolicy: string; product: { status: string }; price: string } | null)[] }>(gql.EXCHANGE_VARIANTS_QUERY, { ids })
      for (const id of ids) {
        const variant = variants.nodes.find(item => item?.id === id)
        const quantity = lines.filter(line => line.exchangeVariantId === id).reduce((sum, line) => sum + line.quantity, 0)
        if (!variant || variant.product.status !== 'ACTIVE' || variant.inventoryQuantity === null || variant.inventoryQuantity < quantity || !/^\d+(\.\d+)?$/.test(variant.price)) throw new CustomerAuthError(409, 'An exchange variant is unavailable. Select an in-stock variant.')
      }
      if (!state.fulfillmentsCount || state.fulfillmentsCount.precision !== 'EXACT' || state.fulfillmentsCount.count !== state.fulfillments.length || state.fulfillments.some(item => item.fulfillmentLineItems.pageInfo.hasNextPage)) throw new CustomerAuthError(409, 'Review this return in Shopify.')
      const returnLineItems = lines.flatMap(line => {
        let remaining = line.quantity
        const items = state.fulfillments.filter(item => item.status === 'SUCCESS').flatMap(item => item.fulfillmentLineItems.nodes).filter(item => item.lineItem.id === line.lineItemId).flatMap(item => {
          const quantity = Math.min(remaining, item.quantity); remaining -= quantity
          return quantity ? [{ fulfillmentLineItemId: item.id, quantity, returnReasonNote: record.payload.reason || marker(record) }] : []
        })
        if (remaining) throw new CustomerAuthError(409, 'The selected quantity has not been fulfilled.')
        return items
      })
      query = gql.CREATE_EXCHANGE_MUTATION; variables = { input: { orderId: record.orderId, returnLineItems, exchangeLineItems: lines.map(line => ({ variantId: line.exchangeVariantId, quantity: line.quantity })) } }
    }
    if (!query) throw new CustomerAuthError(400, 'Unsupported merchant operation.')
    await save(record, 'executing', 'Processing in Shopify.')
    try {
      const result = await checkedMutation(client, record, query, variables)
      if (result.refund) record.nativeRefundId = (result.refund as { id: string }).id
      if (result.return) record.nativeReturnId = (result.return as { id: string }).id
      if (result.job) record.jobId = (result.job as { id: string }).id
      await deps.ledger.write(record)
      return await reconcile(record, client)
    } catch (error) {
      if (error instanceof CustomerAuthError && error.statusCode === 422) return save(record, 'rejected', error.message)
      return save(record, 'uncertain', 'Shopify outcome is not confirmed. Merchant reconciliation is required before further operations.')
    }
  }
  return {
    owned,
    async resolveReturnOrder(id: string) {
      const result = await deps.admin.request<{ return: { order: { id: string } } | null }>(gql.RETURN_ORDER_QUERY, { id })
      return result.return?.order.id || null
    },
    async submit(customerId: string, orderId: string, raw: unknown) {
      const input = parseOrderAction(raw)
      // IDs address global ledger files, so reserve the ID before taking its order lock.
      // This also prevents different orders from racing to overwrite one journal.
      return orderLock(`request:${input.requestId}`, () => orderLock(`order:${orderId}`, async () => {
        const customerOrder = await deps.readCustomer(customerId, orderId)
        const fingerprint = createHash('sha256').update(JSON.stringify({ customerId, orderId, input })).digest('hex')
        const existing = await deps.ledger.read(input.requestId)
        if (existing) {
          if (existing.customerId !== customerId || existing.orderId !== orderId || existing.fingerprint !== fingerprint) throw new CustomerAuthError(409, 'This request ID is already in use.')
          return ['uncertain', 'executing'].includes(existing.status) ? reconcile(existing, deps.admin) : existing
        }
        const other = (await deps.ledger.list(customerId, orderId)).find(item => item.action !== 'confirm_receipt' && ['pending', 'approved', 'executing', 'uncertain'].includes(item.status))
        if (other && input.action !== 'confirm_receipt') throw new CustomerAuthError(409, 'Wait for the existing order request to be resolved.')
        if (!customerOrder.actions[input.action].eligible) throw new CustomerAuthError(409, 'This action is unavailable for the current order.')
        for (const line of input.lines || []) if (!customerOrder.lines.some(item => item.id === line.lineItemId && item.refundableQuantity >= line.quantity)) throw new CustomerAuthError(400, 'Invalid item quantity.')
        const record: OrderRecord = { id: input.requestId, orderId, customerId, fingerprint, action: input.action, payload: input, createdAt: now(), updatedAt: now(), status: 'pending', baselineReturnIds: customerOrder.returns.map(item => item.id) }
        await deps.ledger.write(record)
        if (input.action === 'confirm_receipt') {
          if (!customerOrder.fulfillments.some(item => item.id === input.fulfillmentId && item.status === 'SUCCESS')) return save(record, 'rejected', 'This parcel has not been fulfilled.')
          return save(record, 'completed', 'Your receipt declaration is recorded. Carrier status is unchanged.')
        }
        if (input.action === 'return') {
          await save(record, 'executing', 'Submitting the return request to Shopify.')
          try { record.nativeReturnId = await deps.nativeReturn(orderId, input); return await save(record, 'pending', 'Return submitted to Shopify for merchant review.') }
          catch (error) { return save(record, error instanceof CustomerAuthError && error.statusCode === 422 ? 'rejected' : 'uncertain', 'Return submission could not be confirmed. Merchant review is required.') }
        }
        if (input.action === 'cancel' || input.action === 'change_address') return perform(record, deps.admin, false)
        return save(record, 'pending', 'Request submitted for merchant review. No refund or exchange has been processed.')
      }))
    },
    async decide(id: string, value: unknown, client: ShopifyAdminClient) {
      const decision = value as MerchantOrderDecision
      if (!decision || !['approve', 'reject', 'reconcile'].includes(decision.decision) || (decision.reason !== undefined && (typeof decision.reason !== 'string' || decision.reason.length > 250))) throw new CustomerAuthError(400, 'Invalid merchant decision.')
      const found = await deps.ledger.read(id)
      if (!found) throw new CustomerAuthError(404, 'Request not found.')
      return orderLock(`order:${found.orderId}`, async () => {
        const record = (await deps.ledger.read(id))!
        await owned(client, record.customerId, record.orderId)
        if (decision.decision === 'reconcile' || ['executing', 'uncertain', 'approved'].includes(record.status)) return reconcile(record, client)
        if (record.status !== 'pending') return record
        record.decisionReason = decision.reason || 'Merchant reviewed'
        record.merchantApproved = decision.decision === 'approve'
        if (decision.decision === 'reject') {
          if (record.nativeReturnId) {
            await save(record, 'executing', 'Declining the Shopify return.')
            try { await checkedMutation(client, record, gql.DECLINE_RETURN_MUTATION, { id: record.nativeReturnId, note: record.decisionReason }) }
            catch { return save(record, 'uncertain', 'Return decline outcome is unknown; reconcile in Shopify.') }
          }
          return save(record, 'rejected', decision.reason || 'The merchant declined this request.')
        }
        return perform(record, client, true)
      })
    },
    async reconcileOrder(orderId: string) {
      return orderLock(`order:${orderId}`, async () => {
        for (const record of await deps.ledger.list(undefined, orderId)) if (['executing', 'uncertain', 'approved'].includes(record.status) || record.status === 'pending' && (record.nativeReturnId || record.action === 'change_address')) await reconcile(record, deps.admin)
      })
    },
  }
}
