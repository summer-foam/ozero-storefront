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
      sort: 'newest',
    }, fetcher)

    expect(result).toEqual({
      page: { current_page: 1, per_page: 6, total: 4, reviews: [] },
      counts: { 5: 3, 4: 1, 3: 0, 2: 0, 1: 0 },
    })
    expect(fetcher).toHaveBeenNthCalledWith(1,
      'https://api.judge.me/api/v1/products/-1?shop_domain=ozero.myshopify.com&api_token=private-token&external_id=123',
    )
    expect(fetcher).toHaveBeenNthCalledWith(2,
      'https://api.judge.me/api/v1/reviews?shop_domain=ozero.myshopify.com&api_token=private-token&product_id=88&published=true&page=1&per_page=6',
    )
    expect(fetcher).toHaveBeenNthCalledWith(3,
      'https://api.judge.me/api/v1/reviews/count?shop_domain=ozero.myshopify.com&api_token=private-token&product_id=88&published=true&rating=5',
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

  it('searches, filters, sorts, and pages across the complete published review set', async () => {
    const review = (id: number, rating: number, title: string, body: string, created_at: string) => ({
      id, rating, title, body, created_at, reviewer: { name: id === 3 ? 'Maya' : 'Other' },
    })
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ product: { id: 88 } })
      .mockResolvedValueOnce({ current_page: 1, per_page: 100, total: 4, reviews: [
        review(1, 5, 'Warm', 'Excellent grip', '2026-01-01T00:00:00Z'),
        review(2, 4, 'Soft', 'Warm lining', '2026-01-04T00:00:00Z'),
        review(3, 5, 'Daily pair', 'Warm commute', '2026-01-03T00:00:00Z'),
        review(4, 5, 'Backup', 'Warm enough', '2026-01-02T00:00:00Z'),
      ] })
      .mockResolvedValueOnce({ count: 3 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })

    const result = await fetchJudgeMeProductReviews({
      shopDomain: 'ozero.myshopify.com', apiToken: 'private-token', productId: '123',
      pageIndex: 1, pageSize: 1, search: 'warm', rating: 5, sort: 'newest',
    }, fetcher)

    expect(result.page).toMatchObject({ current_page: 2, per_page: 1, total: 3 })
    expect(result.page.reviews?.map(item => item.id)).toEqual([4])
    expect(fetcher.mock.calls.filter(([url]) => String(url).includes('/reviews?'))).toHaveLength(1)
    expect(String(fetcher.mock.calls[1]?.[0])).toContain('per_page=100')
  })

  it('refuses to claim complete query results above the retrieval bound', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ product: { id: 88 } })
      .mockResolvedValueOnce({ current_page: 1, per_page: 100, total: 1001, reviews: [] })
      .mockResolvedValue({ count: 0 })

    await expect(fetchJudgeMeProductReviews({
      shopDomain: 'ozero.myshopify.com', apiToken: 'private-token', productId: '123',
      pageIndex: 0, pageSize: 6, search: 'warm', sort: 'newest',
    }, fetcher)).rejects.toThrow('complete review query limit')
  })

  it('rejects an incomplete upstream page instead of presenting it as complete', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ product: { id: 88 } })
      .mockResolvedValueOnce({ current_page: 1, per_page: 100, total: 2, reviews: [{ id: 1, rating: 5 }] })
      .mockResolvedValueOnce({ count: 2 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })
    await expect(fetchJudgeMeProductReviews({
      shopDomain: 'ozero.myshopify.com', apiToken: 'private-token', productId: '123',
      pageIndex: 0, pageSize: 6, sort: 'highest',
    }, fetcher)).rejects.toThrow('incomplete complete-review query')
  })
})
