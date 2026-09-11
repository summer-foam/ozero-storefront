import { normalizeShopifyDomain } from '~~/config/shopify-runtime'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import type { ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import type { CustomerServerSession } from './customer'
import { mapCustomerProfile, mapCustomerAddress, normalizeCustomerAddressId, parseCustomerAddressInput, parseCustomerProfileInput, toShopifyCustomerAddress, type ShopifyProfileCustomer, type ShopifyPrivateProfile, type ShopifyCustomerAddress } from '~~/services/adapters/customer-profile.adapter'

export type CustomerAccountRequest = <T>(accessToken: string, query: string, variables?: Record<string, unknown>) => Promise<T>
type Session = Pick<CustomerServerSession, 'accessToken' | 'user'>
type MutationResult = { userErrors: { message: string }[]; customer?: { id: string } | null; customerAddress?: { id: string } | null; deletedAddressId?: string | null }

export const PROFILE_QUERY = `query AccountProfile { customer { id firstName lastName emailAddress { emailAddress marketingState } } }`
export const PRIVATE_PROFILE_QUERY = `query AccountPrivateProfile($id: ID!) { customer(id: $id) { id nickname: metafield(key: "nickname") { jsonValue } birthday: metafield(key: "birthday") { jsonValue } gender: metafield(key: "gender") { jsonValue } } }`
export const PROFILE_UPDATE = `mutation AccountProfileUpdate($input: CustomerUpdateInput!) { customerUpdate(input: $input) { customer { id } userErrors { field message } } }`
export const PROFILE_FIELDS_SET = `mutation AccountProfileFieldsSet($metafields: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $metafields) { metafields { key } userErrors { field message } } }`
export const PROFILE_FIELDS_DELETE = `mutation AccountProfileFieldsDelete($metafields: [MetafieldIdentifierInput!]!) { metafieldsDelete(metafields: $metafields) { deletedMetafields { key } userErrors { field message } } }`
export const MARKETING_SUBSCRIBE = `mutation AccountMarketingSubscribe { customerEmailMarketingSubscribe { emailAddress { marketingState } userErrors { field message } } }`
export const MARKETING_UNSUBSCRIBE = `mutation AccountMarketingUnsubscribe { customerEmailMarketingUnsubscribe { emailAddress { marketingState } userErrors { field message } } }`
export const ADDRESSES_QUERY = `query AccountAddresses($after: String) { customer { id defaultAddress { id } addresses(first: 100, after: $after) { nodes { id firstName lastName company address1 address2 city territoryCode zoneCode zip phoneNumber } pageInfo { hasNextPage endCursor } } } }`
export const ADDRESS_CREATE = `mutation AccountAddressCreate($address: CustomerAddressInput!, $defaultAddress: Boolean) { customerAddressCreate(address: $address, defaultAddress: $defaultAddress) { customerAddress { id } userErrors { field message } } }`
export const ADDRESS_UPDATE = `mutation AccountAddressUpdate($id: ID!, $address: CustomerAddressInput, $defaultAddress: Boolean) { customerAddressUpdate(addressId: $id, address: $address, defaultAddress: $defaultAddress) { customerAddress { id } userErrors { field message } } }`
export const ADDRESS_DELETE = `mutation AccountAddressDelete($id: ID!) { customerAddressDelete(addressId: $id) { deletedAddressId userErrors { field message } } }`

export function createCustomerAccountRequester(storeDomain: string, fetcher: typeof $fetch = $fetch): CustomerAccountRequest {
  const domain = normalizeShopifyDomain(storeDomain)
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(domain)) throw new CustomerAuthError(503, 'Customer accounts are not configured.')
  return async <T>(accessToken: string, query: string, variables: Record<string, unknown> = {}): Promise<T> => {
    try {
      const discovery = await fetcher<{ graphql_api: string }>(`https://${domain}/.well-known/customer-account-api`, { timeout: 10000, retry: 0 })
      const url = new URL(discovery.graphql_api)
      if (url.protocol !== 'https:' || url.username || url.password || url.port || !(url.hostname === 'shopify.com' || url.hostname.endsWith('.shopify.com') || url.hostname === domain)) throw new Error('Invalid endpoint')
      const result = await fetcher<{ data?: T; errors?: unknown[] }>(url.toString(), { method: 'POST', retry: 0, timeout: 10000, redirect: 'error', headers: { Authorization: accessToken }, body: { query, variables } })
      if (result.errors?.length || !result.data) throw new Error('Invalid customer response')
      return result.data
    } catch (error) {
      if ((error as { status?: number }).status === 401) throw new CustomerAuthError(401, 'Please sign in again.')
      throw new CustomerAuthError(502, 'Your account is temporarily unavailable. Please reload before retrying changes.')
    }
  }
}

export async function requestCustomerAccount<T>(accessToken: string, query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const { customerConfig } = await import('~~/server/utils/shopify/customer-session')
  return createCustomerAccountRequester(customerConfig().storeDomain)<T>(accessToken, query, variables)
}

function assertOwner(customer: { id: string } | null, session: Session) {
  if (!/^gid:\/\/shopify\/Customer\/\d+$/.test(session.user.id) || !customer || customer.id !== session.user.id) throw new CustomerAuthError(403, 'This account does not match your session. Please sign in again.')
}
function assertMutation(payload: MutationResult | undefined) {
  if (!payload || !Array.isArray(payload.userErrors)) throw new CustomerAuthError(502, 'Shopify did not confirm the change. Reload before retrying.')
  if (payload.userErrors.length) throw new CustomerAuthError(400, 'Shopify could not save these details. Check the fields and try again.')
}

export function createCustomerAccountService(request: CustomerAccountRequest, admin: ShopifyAdminClient) {
  async function customer(session: Session) {
    const result = await request<{ customer: ShopifyProfileCustomer | null }>(session.accessToken, PROFILE_QUERY)
    assertOwner(result.customer, session)
    return result.customer!
  }
  async function getProfile(session: Session) {
    const native = await customer(session)
    const data = await admin.request<{ customer: ShopifyPrivateProfile | null }>(PRIVATE_PROFILE_QUERY, { id: session.user.id })
    if (!data.customer || data.customer.id !== session.user.id) throw new CustomerAuthError(502, 'Your profile could not be loaded.')
    return mapCustomerProfile(native, data.customer)
  }
  async function updateProfile(session: Session, value: unknown) {
    const input = parseCustomerProfileInput(value)
    const current = await customer(session)
    let saved = false
    try {
      if (current.firstName !== input.firstName || current.lastName !== input.lastName) {
        const result = await request<{ customerUpdate: MutationResult }>(session.accessToken, PROFILE_UPDATE, { input: { firstName: input.firstName, lastName: input.lastName } })
        assertMutation(result.customerUpdate)
        if (result.customerUpdate.customer?.id !== session.user.id) throw new CustomerAuthError(502, 'Shopify did not confirm the profile change. Reload before retrying.')
        saved = true
      }
      const fields = ['nickname', 'birthday', 'gender'] as const
      const set = fields.filter(key => input[key]).map(key => ({ ownerId: session.user.id, key, type: key === 'birthday' ? 'date' : 'single_line_text_field', value: input[key] }))
      const clear = fields.filter(key => !input[key]).map(key => ({ ownerId: session.user.id, namespace: '$app', key }))
      if (set.length) { const result = await admin.request<{ metafieldsSet: MutationResult }>(PROFILE_FIELDS_SET, { metafields: set }); assertMutation(result.metafieldsSet); saved = true }
      if (clear.length) { const result = await admin.request<{ metafieldsDelete: MutationResult }>(PROFILE_FIELDS_DELETE, { metafields: clear }); assertMutation(result.metafieldsDelete); saved = true }
      if (input.acceptsMarketing !== (current.emailAddress?.marketingState === 'SUBSCRIBED')) {
        const key = input.acceptsMarketing ? 'customerEmailMarketingSubscribe' : 'customerEmailMarketingUnsubscribe'
        const result = await request<Record<string, MutationResult>>(session.accessToken, input.acceptsMarketing ? MARKETING_SUBSCRIBE : MARKETING_UNSUBSCRIBE)
        assertMutation(result[key]); saved = true
      }
      return await getProfile(session)
    } catch (error) {
      if (saved) throw new CustomerAuthError(502, 'Some profile changes were saved, but the complete update could not be confirmed. Reload your profile before trying again.')
      throw error
    }
  }
  async function getAddresses(session: Session) {
    const addresses: ShopifyCustomerAddress[] = []
    let after: string | null = null
    let defaultId: string | undefined
    for (let page = 0; page < 20; page++) {
      const result: { customer: { id: string; defaultAddress?: { id: string } | null; addresses: { nodes: ShopifyCustomerAddress[]; pageInfo: { hasNextPage: boolean; endCursor?: string | null } } } | null } = await request(session.accessToken, ADDRESSES_QUERY, { after })
      assertOwner(result.customer, session)
      const data = result.customer!
      defaultId = data.defaultAddress?.id
      addresses.push(...data.addresses.nodes)
      if (!data.addresses.pageInfo.hasNextPage) return addresses.map(address => mapCustomerAddress(address, defaultId))
      const cursor = data.addresses.pageInfo.endCursor
      if (!cursor || cursor === after) break
      after = cursor
    }
    throw new CustomerAuthError(502, 'Your address list could not be fully loaded.')
  }
  async function ownedAddress(session: Session, value: unknown) {
    const id = normalizeCustomerAddressId(value)
    const addresses = await getAddresses(session)
    if (!addresses.some(address => address.id === id)) throw new CustomerAuthError(404, 'Address not found.')
    return id
  }
  async function saveAddress(session: Session, value: unknown, addressId?: unknown) {
    const input = parseCustomerAddressInput(value)
    const id = addressId === undefined ? undefined : await ownedAddress(session, addressId)
    const key = id ? 'customerAddressUpdate' : 'customerAddressCreate'
    const result = await request<Record<string, MutationResult>>(session.accessToken, id ? ADDRESS_UPDATE : ADDRESS_CREATE, { ...(id ? { id } : {}), address: toShopifyCustomerAddress(input), defaultAddress: input.isDefault })
    assertMutation(result[key])
    if (!result[key]?.customerAddress?.id) throw new CustomerAuthError(502, 'Shopify did not confirm the address change. Reload before retrying.')
    return { ok: true as const }
  }
  async function deleteAddress(session: Session, value: unknown) {
    const id = await ownedAddress(session, value)
    const result = await request<{ customerAddressDelete: MutationResult }>(session.accessToken, ADDRESS_DELETE, { id })
    assertMutation(result.customerAddressDelete)
    if (result.customerAddressDelete.deletedAddressId !== id) throw new CustomerAuthError(502, 'Shopify did not confirm the deletion. Reload before retrying.')
    return { ok: true as const }
  }
  async function setDefaultAddress(session: Session, value: unknown) {
    const id = await ownedAddress(session, value)
    const result = await request<{ customerAddressUpdate: MutationResult }>(session.accessToken, ADDRESS_UPDATE, { id, defaultAddress: true })
    assertMutation(result.customerAddressUpdate)
    if (result.customerAddressUpdate.customerAddress?.id !== id) throw new CustomerAuthError(502, 'Shopify did not confirm the default address. Reload before retrying.')
    return { ok: true as const }
  }
  return { getProfile, updateProfile, getAddresses, saveAddress, deleteAddress, setDefaultAddress }
}
