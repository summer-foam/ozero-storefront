import { describe, expect, it, vi } from 'vitest'
import { createEmailCustomerGateway } from '../../../server/utils/account-email/customer'
import type { ShopifyAdminClient } from '../../../server/utils/shopify/admin'

describe('email change Shopify customer binding', () => {
  it('updates only the session customer ID without creating, merging or changing orders', async () => {
    const request = vi.fn().mockResolvedValue({ customerUpdate: { customer: { id: 'gid://shopify/Customer/7', defaultEmailAddress: { emailAddress: 'new@example.com' } }, userErrors: [] } })
    const gateway = createEmailCustomerGateway({ request } as ShopifyAdminClient)
    expect(await gateway.updateEmail('gid://shopify/Customer/7', 'new@example.com')).toEqual({ ok: true })
    expect(request).toHaveBeenCalledWith(expect.stringContaining('customerUpdate'), { input: { id: 'gid://shopify/Customer/7', email: 'new@example.com' } })
  })
  it('rejects wrong customer responses and treats mismatched updates as ambiguous', async () => {
    const customer = { id: 'gid://shopify/Customer/8', defaultEmailAddress: { emailAddress: 'new@example.com' } }
    const request = vi.fn().mockResolvedValue({ customer, customerUpdate: { customer, userErrors: [] } })
    const gateway = createEmailCustomerGateway({ request } as ShopifyAdminClient)
    await expect(gateway.readEmail('gid://shopify/Customer/7')).rejects.toThrow()
    await expect(gateway.updateEmail('gid://shopify/Customer/7', 'new@example.com')).rejects.toThrow()
  })
  it('returns explicit rejection without exposing Shopify user error detail', async () => {
    const gateway = createEmailCustomerGateway({ request: vi.fn().mockResolvedValue({ customerUpdate: { customer: null, userErrors: [{ message: 'private detail' }] } }) } as ShopifyAdminClient)
    expect(await gateway.updateEmail('gid://shopify/Customer/7', 'new@example.com')).toEqual({ ok: false })
  })
})
