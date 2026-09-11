import type { CustomerAddress, CustomerAddressInput, CustomerGender, CustomerProfile, CustomerProfileInput } from '~~/types/customer-profile'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'

export interface ShopifyProfileCustomer {
  id: string
  firstName?: string | null
  lastName?: string | null
  emailAddress?: { emailAddress?: string | null; marketingState?: string } | null
}
export interface ShopifyPrivateProfile {
  id?: string
  nickname?: { jsonValue: unknown } | null
  birthday?: { jsonValue: unknown } | null
  gender?: { jsonValue: unknown } | null
}
export interface ShopifyCustomerAddress {
  id: string
  firstName?: string | null; lastName?: string | null; company?: string | null
  address1?: string | null; address2?: string | null; city?: string | null
  territoryCode?: string | null; zoneCode?: string | null; zip?: string | null; phoneNumber?: string | null
}
const genders: CustomerGender[] = ['', 'female', 'male', 'non_binary', 'prefer_not_to_say']
const string = (value: unknown) => typeof value === 'string' ? value : ''

export function mapCustomerProfile(customer: ShopifyProfileCustomer, fields: ShopifyPrivateProfile): CustomerProfile {
  const gender = string(fields.gender?.jsonValue) as CustomerGender
  return {
    id: customer.id, email: string(customer.emailAddress?.emailAddress), firstName: string(customer.firstName), lastName: string(customer.lastName),
    nickname: string(fields.nickname?.jsonValue), birthday: string(fields.birthday?.jsonValue), gender: genders.includes(gender) ? gender : '',
    acceptsMarketing: customer.emailAddress?.marketingState === 'SUBSCRIBED',
  }
}

export function mapCustomerAddress(address: ShopifyCustomerAddress, defaultId?: string): CustomerAddress {
  return {
    id: address.id, firstName: string(address.firstName), lastName: string(address.lastName), company: string(address.company),
    address1: string(address.address1), address2: string(address.address2), city: string(address.city),
    provinceCode: string(address.zoneCode), countryCode: string(address.territoryCode), zip: string(address.zip), phone: string(address.phoneNumber),
    isDefault: address.id === defaultId,
  }
}

function record(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !keys.includes(key))) throw new CustomerAuthError(400, 'Invalid account fields.')
  return value as Record<string, unknown>
}
function field(body: Record<string, unknown>, key: string, max = 255): string {
  const value = body[key]
  if (typeof value !== 'string' || value.length > max || [...value].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) throw new CustomerAuthError(400, `Invalid ${key}.`)
  return value.trim()
}

export function parseCustomerProfileInput(value: unknown): CustomerProfileInput {
  const body = record(value, ['firstName', 'lastName', 'nickname', 'birthday', 'gender', 'acceptsMarketing'])
  const birthday = field(body, 'birthday', 10)
  const date = new Date(`${birthday}T00:00:00Z`)
  if (birthday && (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== birthday || birthday > new Date().toISOString().slice(0, 10))) throw new CustomerAuthError(400, 'Enter a valid birthday that is not in the future.')
  const gender = field(body, 'gender', 32) as CustomerGender
  if (!genders.includes(gender) || typeof body.acceptsMarketing !== 'boolean') throw new CustomerAuthError(400, 'Invalid profile preferences.')
  return { firstName: field(body, 'firstName', 100), lastName: field(body, 'lastName', 100), nickname: field(body, 'nickname', 100), birthday, gender, acceptsMarketing: body.acceptsMarketing }
}

export function normalizeCustomerAddressId(value: unknown): string {
  if (typeof value !== 'string' || value.length > 1024) throw new CustomerAuthError(400, 'Invalid address ID.')
  let id = value
  try { if (!id.startsWith('gid://')) id = decodeURIComponent(id) } catch { throw new CustomerAuthError(400, 'Invalid address ID.') }
  // Preserve Shopify's optional opaque query suffix; never strip it or accept a different resource.
  if (!/^gid:\/\/shopify\/CustomerAddress\/[^/?#\s\\]+(?:\?[^#\s\\]+)?$/.test(id)) throw new CustomerAuthError(400, 'Invalid address ID.')
  return id
}

export function parseCustomerAddressInput(value: unknown): CustomerAddressInput {
  const keys = ['firstName', 'lastName', 'company', 'address1', 'address2', 'city', 'provinceCode', 'countryCode', 'zip', 'phone', 'isDefault']
  const body = record(value, keys)
  const countryCode = field(body, 'countryCode', 2).toUpperCase()
  const address1 = field(body, 'address1')
  const city = field(body, 'city')
  if (!/^[A-Z]{2}$/.test(countryCode) || !address1 || !city || typeof body.isDefault !== 'boolean') throw new CustomerAuthError(400, 'Enter a street address, city and country.')
  return { firstName: field(body, 'firstName', 100), lastName: field(body, 'lastName', 100), company: field(body, 'company'), address1, address2: field(body, 'address2'), city, provinceCode: field(body, 'provinceCode', 20), countryCode, zip: field(body, 'zip', 30), phone: field(body, 'phone', 40), isDefault: body.isDefault }
}

export function toShopifyCustomerAddress(input: CustomerAddressInput) {
  return { firstName: input.firstName, lastName: input.lastName, company: input.company, address1: input.address1, address2: input.address2, city: input.city, zoneCode: input.provinceCode, territoryCode: input.countryCode, zip: input.zip, phoneNumber: input.phone || null }
}
