export async function getCategories() {
  return createApiClient()('/Categroy/GetCategroys')
}

export async function getCategoryProducts(body: Record<string, unknown>) {
  return createApiClient()('/Categroy/GetCategroysProduct', {
    method: 'POST',
    body
  })
}
