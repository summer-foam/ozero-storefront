/** Private registration context: never attach this to a public order or timeline. */
export interface ShipmentQueryContext { postalCode?: string; countryCode?: string; phoneLast4?: string }
export function shipmentQueryContext(address?: { zip?: string | null; countryCode?: string | null; phone?: string | null } | null): ShipmentQueryContext {
  const postalCode = address?.zip?.trim() || ''
  const countryCode = address?.countryCode?.trim().toUpperCase() || ''
  const phone = address?.phone?.replace(/\D/g, '') || ''
  return {
    ...(/^[a-zA-Z0-9 -]{1,20}$/.test(postalCode) ? { postalCode } : {}),
    ...(/^[A-Z]{2}$/.test(countryCode) ? { countryCode } : {}),
    ...(phone.length >= 4 ? { phoneLast4: phone.slice(-4) } : {}),
  }
}
export function registrationContext(context?: ShipmentQueryContext) {
  return {
    ...(context?.postalCode && /^[a-zA-Z0-9 -]{1,20}$/.test(context.postalCode) ? { destination_postal_code: context.postalCode } : {}),
    ...(context?.countryCode && /^[A-Z]{2}$/.test(context.countryCode) ? { destination_country: context.countryCode } : {}),
    ...(context?.phoneLast4 && /^\d{4}$/.test(context.phoneLast4) ? { phone_number_last_4: context.phoneLast4 } : {}),
  }
}
