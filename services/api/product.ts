import type { RawProductVideosResponse } from '~~/services/adapters/video.adapter'
import type { RawProduct } from '~~/services/adapters/product.adapter'

export async function getProductDetail(params: Record<string, string | number>): Promise<RawProduct> {
  return createApiClient()('/product/GetProductDetailDataSource', {
    method: 'GET',
    query: params,
  }) as unknown as Promise<RawProduct>
}

export interface GetProductVideosParams {
  productId: string | number
  pageIndex: number
  pageSize: number
}

export async function getProductVideos(params: GetProductVideosParams): Promise<RawProductVideosResponse> {
  return createApiClient()('/product/GetProductVideo', {
    method: 'POST',
    body: {
      productId: params.productId,
      pageIndex: params.pageIndex,
      pageSize: params.pageSize,
    },
  }) as unknown as Promise<RawProductVideosResponse>
}

export async function getBestSellersProducts(body: Record<string, unknown>) {
  return createApiClient()('/Product/GetBestSellersProducts', {
    method: 'POST',
    body,
  })
}
