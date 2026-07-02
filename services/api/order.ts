import type { OrderDetail, OrderListResult } from '~~/types/order'
import { mapOrderDetail, mapOrderList } from '~~/services/adapters/order.adapter'
import orderDetailFixture from '~~/services/mocks/order-detail.fixture.json'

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

export async function createOrder(body: Record<string, unknown>) {
  return createApiClient()('/Order/Cart_SettleAccounts', {
    method: 'POST',
    body
  })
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
  if (shouldUseMock()) {
    return mapOrderDetail({
      ...orderDetailFixture,
      orderNum: query.orderNumber || orderDetailFixture.orderNum,
      email: query.email || orderDetailFixture.email,
    })
  }

  const raw = await createApiClient()('/order/GetOrderDetailDataSource', {
    method: 'GET',
    query: {
      orderNum: query.orderNumber,
      ...(query.email ? { email: query.email } : {}),
    },
  })

  return mapOrderDetail(raw)
}
