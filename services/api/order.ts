import type { OrderDetail } from '~~/types/order'
import { mapOrderDetail } from '~~/services/adapters/order.adapter'
import orderDetailFixture from '~~/services/mocks/order-detail.fixture.json'

export interface OrderDetailRequest {
  orderNumber: string
  email?: string
}

function shouldUseMock(): boolean {
  try {
    return !!useRuntimeConfig().public.useMock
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
