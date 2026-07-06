import accountOrderDetailFixture from './account-order-detail.fixture.json'
import orderDetailFixture from './order-detail.fixture.json'

type MockOrderDetailPayload = Record<string, unknown>

export interface MockOrderDetailQuery {
  orderNumber?: string
  email?: string
}

const accountOrderItems = accountOrderDetailFixture.orderDetailResponses
const singleOrderItem = orderDetailFixture.orderDetailResponses

const mockOrderDetails: Record<string, MockOrderDetailPayload> = {
  'MOCK-ORDER': orderDetailFixture,
  'MOCK-26070101': accountOrderDetailFixture,
  'MOCK-PENDING': {
    ...accountOrderDetailFixture,
    orderNum: 'MOCK-PENDING',
    orderState: 0,
    orderStateText: 'Pending payment',
    productTotalPrice: 148,
    totalPrice: 148,
    realTotalPrice: 148,
    orderDetailResponses: accountOrderItems,
  },
  'MOCK-SHIPPED': {
    ...accountOrderDetailFixture,
    orderNum: 'MOCK-SHIPPED',
    orderState: 2,
    orderStateText: 'Awaiting receipt',
    shipMethod: 'UPS Ground | Tracking 1Z999MOCK',
    productTotalPrice: 148,
    totalPrice: 148,
    realTotalPrice: 148,
    orderDetailResponses: accountOrderItems,
  },
  'MOCK-COMPLETE': {
    ...accountOrderDetailFixture,
    orderNum: 'MOCK-COMPLETE',
    orderState: 3,
    orderStateText: 'Completed',
    shipMethod: 'Delivered by UPS Ground',
    productTotalPrice: 148,
    totalPrice: 148,
    realTotalPrice: 148,
    orderDetailResponses: accountOrderItems,
  },
  'MOCK-26062401': {
    ...accountOrderDetailFixture,
    orderNum: 'MOCK-26062401',
    orderState: 3,
    orderStateText: 'Completed',
    paymentType: 'PayPal',
    productTotalPrice: 89,
    totalPrice: 89,
    realTotalPrice: 89,
    orderDetailResponses: singleOrderItem.map((item) => ({
      ...item,
      id: 3,
      productId: 1003,
      skuId: 2003,
      productName: 'OZERO Winter Beanie',
      skuName: 'Navy / One Size',
      productImage: '/generated/about-hero-workshop.png',
      quantity: 1,
      discountPrice: 89,
      actualTotalPrice: 89,
    })),
  },
}

export function getMockOrderDetailPayload(query: MockOrderDetailQuery = {}): MockOrderDetailPayload {
  const requestedOrderNumber = String(query.orderNumber ?? '').trim()
  const key = requestedOrderNumber.toUpperCase()
  const selected = mockOrderDetails[key] ?? orderDetailFixture

  return {
    ...selected,
    orderNum: requestedOrderNumber || String(selected.orderNum ?? orderDetailFixture.orderNum),
    email: query.email || String(selected.email ?? orderDetailFixture.email),
  }
}
