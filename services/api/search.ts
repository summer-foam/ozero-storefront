export async function searchProducts(body: Record<string, unknown>) {
  return createApiClient()('/Search/GetSearchDataSource', {
    method: 'POST',
    body
  })
}
