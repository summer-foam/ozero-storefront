import { describe, expect, it } from 'vitest'
import { merchantFramePolicy } from '../../../server/middleware/merchant-embedding'

describe('Shopify merchant frame policy', () => {
  it('allows only the configured shop and Shopify admin', () => {
    expect(merchantFramePolicy('ozero.myshopify.com')).toBe('frame-ancestors https://ozero.myshopify.com https://admin.shopify.com;')
  })
  it.each(['', 'https://evil.example', 'ozero.myshopify.com.evil.example', "ozero.myshopify.com; frame-ancestors *"] )('fails closed for invalid configuration %s', value => {
    expect(merchantFramePolicy(value)).toBe("frame-ancestors 'none';")
  })
})
