import type { OrderDetail, OrderListResult } from '~~/types/order'
import { mapOrderDetail, mapOrderList } from '~~/services/adapters/order.adapter'
import { getMockOrderDetailPayload } from '~~/services/mocks/order-detail'

export interface OrderDetailRequest {
  orderNumber: string
  email?: string
}

export interface OrderListRequest {
  pageIndex?: number
  pageSize?: number
  orderState?: number
  dateRange?: string[]
}

export interface ConfirmOrderReceiptRequest {
  orderNumber: string
}

export interface OrderActionResult {
  ok: boolean
  message: string
}

function shouldUseMock(): boolean {
  try {
    const config = useRuntimeConfig()
    const apiBase = String(config.public.apiBase ?? '')
    if (apiBase.replace(/\/$/, '') === '/api/mock') return false
    return !!config.public.useMock
  } catch {
    return true
  }
}

export async function getOrderList(request: OrderListRequest = {}): Promise<OrderListResult> {
  if (shouldUseMock()) return mapOrderList(undefined)

  const body: OrderListRequest = {
    ...request,
    dateRange: request.dateRange ?? [],
  }

  const raw = await createApiClient()('/order/GetOrderDataSource', {
    method: 'POST',
    body,
  })

  return mapOrderList(raw)
}

export async function getOrderDetail(query: OrderDetailRequest): Promise<OrderDetail> {
  const orderNumber = query.orderNumber.trim()
  const email = query.email?.trim()

  if (shouldUseMock()) return mapOrderDetail(getMockOrderDetailPayload({ orderNumber, email }))

  // TODO: Verify Tarbo guest/no-token access for this endpoint before relying on it for production order tracking.
  const raw = await createApiClient()('/order/GetOrderDetailDataSource', {
    method: 'GET',
    query: {
      orderNum: orderNumber,
      ...(email ? { email } : {}),
    },
  })

  return mapOrderDetail(raw)
}

export async function confirmOrderReceipt(request: ConfirmOrderReceiptRequest): Promise<OrderActionResult> {
  if (shouldUseMock()) {
    return {
      ok: true,
      message: `Order ${request.orderNumber} was marked as received.`,
    }
  }

  // TODO: Verify whether Tarbo expects /order/OrderCompleted or /member/OrderCompleted before enabling live writes.
  await createApiClient()('/order/OrderCompleted', {
    method: 'PUT',
    query: { orderNum: request.orderNumber },
  })

  return {
    ok: true,
    message: 'Order was marked as received.',
  }
}
