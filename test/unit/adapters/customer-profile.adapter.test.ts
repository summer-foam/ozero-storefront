import { describe, expect, it } from 'vitest'
import { mapCustomerProfile, mapCustomerAddress, parseCustomerProfileInput, parseCustomerAddressInput, normalizeCustomerAddressId } from '~~/services/adapters/customer-profile.adapter'

const profile = { firstName: ' Ryo ', lastName: '', nickname: '', birthday: '', gender: '', acceptsMarketing: false }
describe('customer profile boundary', () => {
  it('normalizes only allowlisted customer and private fields', () => {
    const fields = { nickname: { jsonValue: 'R' }, gender: { jsonValue: 'invalid' }, token: 'secret' }
    expect(mapCustomerProfile({ id: 'gid://shopify/Customer/1', emailAddress: { emailAddress: 'buyer@test.dev', marketingState: 'PENDING' } }, fields)).toEqual({ id: 'gid://shopify/Customer/1', email: 'buyer@test.dev', firstName: '', lastName: '', nickname: 'R', birthday: '', gender: '', acceptsMarketing: false })
  })
  it('accepts cleared optional fields and a real leap-day birthday', () => {
    expect(parseCustomerProfileInput(profile).firstName).toBe('Ryo')
    expect(parseCustomerProfileInput({ ...profile, birthday: '2000-02-29' }).birthday).toBe('2000-02-29')
  })
  it.each(['2001-02-29', '2025-02-30', '2999-01-01', '1/1/2000'])('rejects invalid/future birthday %s', birthday => {
    expect(() => parseCustomerProfileInput({ ...profile, birthday })).toThrow()
  })
  it('rejects unknown gender, non-boolean consent and caller-controlled identity', () => {
    for (const extra of [{ gender: 'other-value' }, { acceptsMarketing: 'true' }, { email: 'new@test.dev' }, { id: 'gid://shopify/Customer/2' }]) expect(() => parseCustomerProfileInput({ ...profile, ...extra })).toThrow()
  })
  it('maps Shopify address names and preserves opaque address IDs', () => {
    const id = 'gid://shopify/CustomerAddress/1?model_name=CustomerAddress'
    expect(normalizeCustomerAddressId(encodeURIComponent(id))).toBe(id)
    expect(mapCustomerAddress({ id, territoryCode: 'JP', zoneCode: 'JP-13', phoneNumber: null }, id)).toMatchObject({ countryCode: 'JP', provinceCode: 'JP-13', phone: '', isDefault: true })
    for (const bad of ['123', 'gid://shopify/Customer/1', '%', 'gid://shopify/CustomerAddress/1#foo']) expect(() => normalizeCustomerAddressId(bad)).toThrow()
  })
  it('validates address fields without accepting owner IDs or silently coercing booleans', () => {
    const input = { firstName: 'R', lastName: 'Y', company: '', address1: '1 Street', address2: '', city: 'Tokyo', countryCode: 'jp', provinceCode: 'JP-13', zip: '100-0001', phone: '', isDefault: true }
    expect(parseCustomerAddressInput(input).countryCode).toBe('JP')
    expect(() => parseCustomerAddressInput({ ...input, customerId: 'other' })).toThrow()
    expect(() => parseCustomerAddressInput({ ...input, address1: '' })).toThrow()
    expect(() => parseCustomerAddressInput({ ...input, isDefault: 'true' })).toThrow()
  })
})
