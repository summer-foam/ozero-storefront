import { describe, expect, it } from 'vitest'
import { mapJudgeMeCustomerReviewPage } from '../../../services/adapters/customer-review.adapter'

describe('personal Judge.me review adapter', () => {
  it('maps explicit publication state and omits reviewer identity and markup', () => {
    const page = mapJudgeMeCustomerReviewPage({
      current_page: 2,
      per_page: 20,
      reviews: [{
        id: 17,
        product_external_id: 987,
        product_title: '<b>Warm Gloves</b>',
        product_handle: 'warm-gloves',
        title: '<img src=x onerror=alert(1)>Excellent',
        body: '<p>Very &amp; warm</p>',
        rating: 5,
        curated: 'ok',
        hidden: false,
        created_at: '2026-09-01T12:30:00Z',
        reviewer: { email: 'private@example.com', name: 'Private Buyer' },
      }],
    }, 2, 20)

    expect(page).toEqual({
      reviews: [{
        id: '17',
        productId: 'gid://shopify/Product/987',
        productTitle: 'Warm Gloves',
        productHandle: 'warm-gloves',
        rating: 5,
        title: 'Excellent',
        body: 'Very & warm',
        createdAt: '2026-09-01T12:30:00.000Z',
        status: 'published',
      }],
      pageInfo: { page: 2, perPage: 20, hasNextPage: false },
    })
    expect(JSON.stringify(page)).not.toContain('private@example.com')
    expect(JSON.stringify(page)).not.toContain('Private Buyer')
  })

  it('uses unpublished only for explicit signals and preserves uncertainty on conflicts', () => {
    const result = mapJudgeMeCustomerReviewPage({
      reviews: [
        { id: 1, product_external_id: 1, rating: 4, curated: 'spam' },
        { id: 2, product_external_id: 2, rating: 3, published: false },
        { id: 3, product_external_id: 3, rating: 2, curated: 'ok', hidden: true },
        { id: 4, product_external_id: 4, rating: 1 },
      ],
    }, 1, 20)
    expect(result.reviews.map(review => review.status)).toEqual(['unpublished', 'unpublished', 'unknown', 'unknown'])
  })

  it('drops malformed records and only advertises another page when the requested page is full', () => {
    const reviews = Array.from({ length: 20 }, (_, index) => ({ id: index + 1, product_external_id: index + 10, rating: 5 }))
    reviews[5] = { id: 6, product_external_id: 15, rating: 9 }
    const result = mapJudgeMeCustomerReviewPage({ current_page: 99, per_page: 100, reviews }, 3, 20)
    expect(result.pageInfo).toEqual({ page: 3, perPage: 20, hasNextPage: true })
    expect(result.reviews).toHaveLength(19)
  })
})
