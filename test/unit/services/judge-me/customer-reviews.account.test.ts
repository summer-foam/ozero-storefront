import { describe, expect, it, vi } from 'vitest'
import { CustomerAuthError } from '../../../../server/utils/shopify/customer-auth'
import {
  JudgeMeSubmissionUncertainError,
  createJudgeMeCustomerReviewClient,
  readReviewCustomerIdentity,
} from '../../../../services/judge-me/customer-reviews'

describe('Judge.me customer review client', () => {
  it('filters private review reads by the current email without putting the token in the URL', async () => {
    const fetcher = vi.fn().mockResolvedValue({ status: 200, body: { current_page: 2, per_page: 20, reviews: [] } })
    const client = createJudgeMeCustomerReviewClient({ shopDomain: 'shop.myshopify.com', apiToken: 'private-token' }, fetcher)
    await expect(client.list('Buyer+tag@example.com', 2)).resolves.toMatchObject({ pageInfo: { page: 2, perPage: 20 } })
    const [url, options] = fetcher.mock.calls[0]!
    expect(url).toContain('reviewer_email=Buyer%2Btag%40example.com')
    expect(url).toContain('shop_domain=shop.myshopify.com')
    expect(url).not.toContain('private-token')
    expect(options).toMatchObject({ method: 'GET', headers: { 'X-Api-Token': 'private-token' } })
  })

  it('drops any upstream review that is not explicitly owned by the requested reviewer email', async () => {
    const fetcher = vi.fn().mockResolvedValue({ status: 200, body: {
      current_page: 1,
      per_page: 20,
      reviews: [
        { id: 1, product_external_id: 10, rating: 5, reviewer: { email: 'BUYER@example.com' } },
        { id: 2, product_external_id: 11, rating: 1, reviewer: { email: 'other@example.com' } },
        { id: 3, product_external_id: 12, rating: 3 },
      ],
    } })
    const client = createJudgeMeCustomerReviewClient({ shopDomain: 'shop.myshopify.com', apiToken: 'private-token' }, fetcher)
    const page = await client.list('buyer@example.com', 1)
    expect(page.reviews.map(review => review.id)).toEqual(['1'])
  })

  it('creates once with the external Shopify product ID and server-owned identity', async () => {
    const fetcher = vi.fn().mockResolvedValue({ status: 200, body: undefined })
    const client = createJudgeMeCustomerReviewClient({ shopDomain: 'shop.myshopify.com', apiToken: 'private-token' }, fetcher)
    await expect(client.create({ productId: 'gid://shopify/Product/987', email: 'buyer@example.com', name: 'Jane Buyer', rating: 5, title: 'Warm', body: 'Very warm' })).resolves.toEqual({ outcome: 'accepted' })
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher.mock.calls[0]![1]).toMatchObject({
      method: 'POST',
      headers: { 'X-Api-Token': 'private-token', 'Content-Type': 'application/json' },
      body: { shop_domain: 'shop.myshopify.com', platform: 'shopify', id: 987, email: 'buyer@example.com', name: 'Jane Buyer', rating: 5, title: 'Warm', body: 'Very warm' },
    })
  })

  it('classifies transport and server failures as uncertain without retrying', async () => {
    for (const response of [new Error('socket token-secret'), { status: 503, body: { secret: 'upstream' } }]) {
      const fetcher = vi.fn().mockImplementation(async () => { if (response instanceof Error) throw response; return response })
      const client = createJudgeMeCustomerReviewClient({ shopDomain: 'shop.myshopify.com', apiToken: 'token' }, fetcher)
      await expect(client.create({ productId: 'gid://shopify/Product/1', email: 'buyer@example.com', name: 'Buyer', rating: 4, title: '', body: 'Good' })).rejects.toBeInstanceOf(JudgeMeSubmissionUncertainError)
      expect(fetcher).toHaveBeenCalledTimes(1)
    }
  })

  it('treats an explicit client rejection as confirmed and sanitizes it', async () => {
    const fetcher = vi.fn().mockResolvedValue({ status: 422, body: { error: 'private upstream detail' } })
    const client = createJudgeMeCustomerReviewClient({ shopDomain: 'shop.myshopify.com', apiToken: 'token' }, fetcher)
    await expect(client.create({ productId: 'gid://shopify/Product/1', email: 'buyer@example.com', name: 'Buyer', rating: 4, title: '', body: 'Good' })).rejects.toMatchObject({ statusCode: 422, message: 'Judge.me could not accept this review. Check it and try again.' })
  })

  it('resolves and verifies the current Customer Account email and display name', async () => {
    const request = vi.fn().mockResolvedValue({ customer: { id: 'gid://shopify/Customer/7', firstName: ' Jane ', lastName: ' Buyer ', emailAddress: { emailAddress: 'Buyer@Example.com' } } })
    await expect(readReviewCustomerIdentity('access', 'gid://shopify/Customer/7', request)).resolves.toEqual({ email: 'Buyer@Example.com', name: 'Jane Buyer' })
    expect(String(request.mock.calls[0]![1])).toContain('emailAddress')
    request.mockResolvedValueOnce({ customer: { id: 'gid://shopify/Customer/8', emailAddress: { emailAddress: 'other@example.com' } } })
    await expect(readReviewCustomerIdentity('access', 'gid://shopify/Customer/7', request)).rejects.toBeInstanceOf(CustomerAuthError)
  })
})
