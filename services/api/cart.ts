export async function getShoppingCart(body: Record<string, unknown>) {
  return createApiClient()('/ShoppingCart/GetShoppingCartDataSource', {
    method: 'POST',
    body
  })
}

export async function insertCart(body: Record<string, unknown>) {
  return createApiClient()('/ShoppingCart/InsertCart', {
    method: 'POST',
    body
  })
}
