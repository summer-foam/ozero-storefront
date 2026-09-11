import { describe, expect, it, vi } from 'vitest'
import { createCustomerAccountService, createCustomerAccountRequester, type CustomerAccountRequest } from '~~/services/shopify/customer-account'

const id = 'gid://shopify/Customer/1'
const session = { user: { id, email: 'buyer@test.dev' }, accessToken: 'private' }
const input = { firstName: 'R', lastName: 'Y', nickname: '', birthday: '', gender: '', acceptsMarketing: false }
describe('customer account service', () => {
  it('refuses Admin profile reads for a mismatched Customer API identity', async () => {
    const admin = { request: vi.fn() }
    const service = createCustomerAccountService(vi.fn().mockResolvedValue({ customer: { id: 'gid://shopify/Customer/2' } }), admin)
    await expect(service.getProfile(session)).rejects.toMatchObject({ statusCode: 403 })
    expect(admin.request).not.toHaveBeenCalled()
  })
  it('reports partial persistence when custom fields fail after native names save', async () => {
    const request = vi.fn().mockResolvedValueOnce({ customer: { id, firstName: '', emailAddress: { marketingState: 'NOT_SUBSCRIBED' } } }).mockResolvedValueOnce({ customerUpdate: { customer: { id }, userErrors: [] } })
    const admin = { request: vi.fn().mockRejectedValue(new Error('private upstream token')) }
    await expect(createCustomerAccountService(request, admin).updateProfile(session, input)).rejects.toMatchObject({ statusCode: 502, message: expect.stringContaining('Some profile changes were saved') })
  })
  it('rejects Shopify user errors without pretending a native update saved', async () => {
    const request = vi.fn().mockResolvedValueOnce({ customer: { id } }).mockResolvedValueOnce({ customerUpdate: { customer: null, userErrors: [{ message: 'private error' }] } })
    const admin = { request: vi.fn() }
    await expect(createCustomerAccountService(request, admin).updateProfile(session, input)).rejects.toMatchObject({ statusCode: 400 })
    expect(admin.request).not.toHaveBeenCalled()
  })
  it('refuses mutation of another customer address', async () => {
    const request = vi.fn().mockResolvedValue({ customer: { id, addresses: { nodes: [], pageInfo: { hasNextPage: false } } } })
    await expect(createCustomerAccountService(request, { request: vi.fn() }).deleteAddress(session, 'gid://shopify/CustomerAddress/2')).rejects.toMatchObject({ statusCode: 404 })
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('does not send credentials to an untrusted discovery endpoint and sanitizes errors', async () => {
    const fetcher = vi.fn().mockResolvedValue({ graphql_api: 'http://evil.test/api' })
    const request = createCustomerAccountRequester('example.myshopify.com', fetcher as unknown as typeof $fetch)
    await expect(request('secret', 'query { customer { id } }')).rejects.toMatchObject({ statusCode: 502 })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
  it('maps paginated addresses and the default address without dropping later pages', async () => {
    const firstId = 'gid://shopify/CustomerAddress/1'
    const lastId = 'gid://shopify/CustomerAddress/2'
    const request = vi.fn().mockResolvedValueOnce({ customer: { id, defaultAddress: { id: lastId }, addresses: { nodes: [{ id: firstId, territoryCode: 'US' }], pageInfo: { hasNextPage: true, endCursor: 'next' } } } }).mockResolvedValueOnce({ customer: { id, defaultAddress: { id: lastId }, addresses: { nodes: [{ id: lastId, territoryCode: 'JP' }], pageInfo: { hasNextPage: false } } } })
    const result = await createCustomerAccountService(request, { request: vi.fn() }).getAddresses(session)
    expect(result.map(address => [address.id, address.countryCode, address.isDefault])).toEqual([[firstId, 'US', false], [lastId, 'JP', true]])
  })
  it('clears optional app fields and persists native marketing preference for the session owner', async () => {
    const persisted = { firstName: 'Before', lastName: '', marketingState: 'NOT_SUBSCRIBED', nickname: 'old', birthday: '1990-01-01', gender: 'female' }
    const request: CustomerAccountRequest = async <T>(_token: string, query: string, variables?: Record<string, unknown>): Promise<T> => {
      if (query.includes('mutation AccountProfileUpdate')) { Object.assign(persisted, variables?.input); return { customerUpdate: { customer: { id }, userErrors: [] } } as T }
      if (query.includes('mutation AccountMarketingSubscribe')) { persisted.marketingState = 'SUBSCRIBED'; return { customerEmailMarketingSubscribe: { userErrors: [] } } as T }
      return { customer: { id, firstName: persisted.firstName, lastName: persisted.lastName, emailAddress: { emailAddress: session.user.email, marketingState: persisted.marketingState } } } as T
    }
    const admin = { async request<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
      if (query.includes('mutation AccountProfileFieldsDelete')) {
        for (const item of variables?.metafields as { ownerId: string; namespace: string; key: 'nickname' | 'birthday' | 'gender' }[]) {
          if (item.ownerId !== id || item.namespace !== '$app') throw new Error('Wrong private owner')
          persisted[item.key] = ''
        }
        return { metafieldsDelete: { userErrors: [] } } as T
      }
      return { customer: { id, nickname: { jsonValue: persisted.nickname }, birthday: { jsonValue: persisted.birthday }, gender: { jsonValue: persisted.gender } } } as T
    } }
    const result = await createCustomerAccountService(request, admin).updateProfile(session, { ...input, acceptsMarketing: true })
    expect(result).toEqual({ ...input, id, email: session.user.email, acceptsMarketing: true })
  })
  it('sends a default-only mutation without overwriting the address snapshot', async () => {
    const addressId = 'gid://shopify/CustomerAddress/9?model_name=CustomerAddress'
    let changes: Record<string, unknown> | undefined
    const request: CustomerAccountRequest = async <T>(_token: string, query: string, variables?: Record<string, unknown>): Promise<T> => {
      if (query.includes('mutation')) { changes = variables; return { customerAddressUpdate: { userErrors: [], customerAddress: { id: addressId } } } as T }
      return { customer: { id, addresses: { nodes: [{ id: addressId }], pageInfo: { hasNextPage: false } } } } as T
    }
    await expect(createCustomerAccountService(request, { request: vi.fn() }).setDefaultAddress(session, encodeURIComponent(addressId))).resolves.toEqual({ ok: true })
    expect(changes).toEqual({ id: addressId, defaultAddress: true })
  })
  it('never returns GraphQL errors or access credentials to the caller', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce({ graphql_api: 'https://shopify.com/123/account/customer/api/2026-07/graphql' }).mockResolvedValueOnce({ errors: [{ message: 'access-private diagnostic' }] })
    const request = createCustomerAccountRequester('example.myshopify.com', fetcher as unknown as typeof $fetch)
    await expect(request('access-private', 'query { customer { id } }')).rejects.toMatchObject({ statusCode: 502, message: 'Your account is temporarily unavailable. Please reload before retrying changes.' })
  })
})
