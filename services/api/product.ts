export async function getProductDetail(params: Record<string, string | number>) {
  return createApiClient()('/Product/GetProductDetailDataSource', {
    method: 'GET',
    query: params
  })
}

export async function getBestSellersProducts(body: Record<string, unknown>) {
  return createApiClient()('/Product/GetBestSellersProducts', {
    method: 'POST',
    body
  })
}
