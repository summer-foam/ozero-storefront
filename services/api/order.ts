export async function createOrder(body: Record<string, unknown>) {
  return createApiClient()('/Order/Cart_SettleAccounts', {
    method: 'POST',
    body
  })
}
