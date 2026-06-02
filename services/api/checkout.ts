export async function checkoutCart(body: Record<string, unknown>) {
  return createApiClient()('/ShoppingCart/CheckOutCart', {
    method: 'POST',
    body
  })
}
