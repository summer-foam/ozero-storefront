import { describe, expect, it, vi } from 'vitest'
import { fetchJudgeMeProductReviews } from '~~/services/judge-me/reviews'

describe('Judge.me reviews service', () => {
  it('resolves a Shopify GID and requests only published reviews plus every rating count', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ product: { id: 88 } })
      .mockResolvedValueOnce({ current_page: 1, per_page: 6, total: 4, reviews: [] })
      .mockResolvedValueOnce({ count: 3 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })

    const result = await fetchJudgeMeProductReviews({
      shopDomain: 'ozero.myshopify.com',
      apiToken: 'private-token',
      productId: 'gid://shopify/Product/123',
      pageIndex: 0,
      pageSize: 6,
    }, fetcher)

    expect(result).toEqual({
      page: { current_page: 1, per_page: 6, total: 4, reviews: [] },
      counts: { 5: 3, 4: 1, 3: 0, 2: 0, 1: 0 },
    })
    expect(fetcher).toHaveBeenNthCalledWith(1,
      'https://api.judge.me/api/v1/products/-1?shop_domain=ozero.myshopify.com&external_id=123',
      { headers: { 'X-Api-Token': 'private-token' } },
    )
    expect(fetcher).toHaveBeenNthCalledWith(2,
      'https://api.judge.me/api/v1/reviews?shop_domain=ozero.myshopify.com&product_id=88&published=true&page=1&per_page=6',
      { headers: { 'X-Api-Token': 'private-token' } },
    )
    expect(fetcher).toHaveBeenNthCalledWith(3,
      'https://api.judge.me/api/v1/reviews/count?shop_domain=ozero.myshopify.com&product_id=88&published=true&rating=5',
      { headers: { 'X-Api-Token': 'private-token' } },
    )
  })

  it('returns an empty page when Judge.me has no product matching the Shopify ID', async () => {
    const fetcher = vi.fn().mockResolvedValue({ product: null })

    await expect(fetchJudgeMeProductReviews({
      shopDomain: 'ozero.myshopify.com',
      apiToken: 'private-token',
      productId: 'gid://shopify/Product/999',
      pageIndex: 0,
      pageSize: 6,
    }, fetcher)).resolves.toEqual({
      page: { current_page: 1, per_page: 6, total: 0, reviews: [] },
      counts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    })
  })
})
