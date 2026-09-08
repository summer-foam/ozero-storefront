import { describe, expect, it, vi } from 'vitest'
import { fetchShopifyProductRecommendations } from '~~/services/shopify/recommendations'

describe('Shopify product recommendations', () => {
  it('maps Storefront recommendations into stable product cards and forwards market context', async () => {
    const client = {
      query: vi.fn().mockResolvedValue({
        productRecommendations: [{
          id: 'gid://shopify/Product/456',
          handle: 'rain-glove',
          title: 'Rain Glove',
          availableForSale: true,
          featuredImage: { url: 'https://cdn.shopify.com/rain.jpg' },
          priceRange: { minVariantPrice: { amount: '35.00', currencyCode: 'USD' } },
          variants: { nodes: [] },
        }],
      }),
    }

    const products = await fetchShopifyProductRecommendations({
      productId: 'gid://shopify/Product/123',
      country: 'US',
      language: 'EN',
    }, client)

    expect(products).toEqual([{
      id: 'gid://shopify/Product/456',
      slug: 'rain-glove',
      title: 'Rain Glove',
      image: 'https://cdn.shopify.com/rain.jpg',
      price: 35,
      currency: 'USD',
      available: true,
    }])
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('productRecommendations(productId: $productId)'),
      { productId: 'gid://shopify/Product/123', country: 'US', language: 'EN' },
    )
  })
})
