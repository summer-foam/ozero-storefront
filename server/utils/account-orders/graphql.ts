export const ADMIN_ORDER_QUERY = `query AccountAdminOrder($id: ID!) { order(id: $id) {
  id name customer { id } cancelledAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { presentmentMoney { amount currencyCode } }
  fulfillmentsCount { count precision }
  shippingAddress { firstName lastName company address1 address2 city countryCodeV2 provinceCode zip phone }
  transactions(first: 100) { kind status }
  fulfillments(first: 10) { id status fulfillmentLineItems(first: 20) { nodes { id quantity lineItem { id } } pageInfo { hasNextPage } } }
  lineItems(first: 100) { nodes { id refundableQuantity } pageInfo { hasNextPage } }
  fulfillmentOrders(first: 50) { nodes { status requestStatus fulfillmentHolds { reason } assignedLocation { location { fulfillmentService { id } } } } pageInfo { hasNextPage } }
  returns(first: 100) { nodes { id status } pageInfo { hasNextPage } }
  refunds { id note transactions(first: 10) { nodes { status kind } pageInfo { hasNextPage } } }
} }`
export const CANCEL_ORDER_MUTATION = `mutation AccountCancel($id: ID!, $refundMethod: OrderCancelRefundMethodInput, $note: String!) { orderCancel(orderId: $id, reason: CUSTOMER, refundMethod: $refundMethod, restock: true, notifyCustomer: true, staffNote: $note) { job { id done } orderCancelUserErrors { field message code } } }`
export const UPDATE_ORDER_MUTATION = `mutation AccountOrderAddress($input: OrderInput!) { orderUpdate(input: $input) { order { id } userErrors { field message } } }`
export const SUGGEST_REFUND_QUERY = `query AccountSuggestedRefund($id: ID!, $lines: [RefundLineItemInput!]!) { order(id: $id) { customer { id } suggestedRefund(refundLineItems: $lines, refundShipping: false) { amountSet { presentmentMoney { amount currencyCode } } maximumRefundableSet { presentmentMoney { amount currencyCode } } suggestedTransactions { kind gateway parentTransaction { id } amountSet { presentmentMoney { amount currencyCode } } maximumRefundableSet { presentmentMoney { amount currencyCode } } } } } }`
export const REFUND_MUTATION = `mutation AccountRefund($input: RefundInput!) { refundCreate(input: $input) { refund { id } userErrors { field message } } }`
export const APPROVE_RETURN_MUTATION = `mutation AccountReturnApprove($id: ID!) { returnApproveRequest(input: {id: $id}) { return { id status } userErrors { field message } } }`
export const DECLINE_RETURN_MUTATION = `mutation AccountReturnDecline($id: ID!, $note: String!) { returnDeclineRequest(input: {id: $id, declineReason: OTHER, declineNote: $note}) { return { id status } userErrors { field message } } }`
export const CREATE_EXCHANGE_MUTATION = `mutation AccountExchange($input: ReturnInput!) { returnCreate(returnInput: $input) { return { id status } userErrors { field message } } }`
export const EXCHANGE_VARIANTS_QUERY = `query AccountExchangeVariants($ids: [ID!]!) { nodes(ids: $ids) { ... on ProductVariant { id inventoryQuantity inventoryPolicy price product { status } } } }`
export const RETURN_ORDER_QUERY = `query AccountReturnOrder($id: ID!) { return(id: $id) { order { id } } }`
