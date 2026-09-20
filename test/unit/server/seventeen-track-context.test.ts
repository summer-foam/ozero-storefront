import { describe, expect, it } from 'vitest'
import { shipmentQueryContext, registrationContext } from '../../../server/utils/seventeen-track/context'
describe('private tracking context', () => {
  it('normalizes only approved fields and sends only the final four phone digits', () => {
    expect(registrationContext(shipmentQueryContext({ zip: ' 100-0001 ', countryCode: 'jp', phone: '+81 90 1234 5678' }))).toEqual({ destination_postal_code: '100-0001', destination_country: 'JP', phone_number_last_4: '5678' })
  })
  it('omits absent and malformed values instead of guessing', () => {
    expect(shipmentQueryContext(null)).toEqual({})
    expect(registrationContext({ postalCode: 'x\nsecret', countryCode: 'Japan', phoneLast4: '+123456789' })).toEqual({})
    expect(shipmentQueryContext({ phone: '123', zip: '<script>', countryCode: 'Japan' })).toEqual({})
  })
})
