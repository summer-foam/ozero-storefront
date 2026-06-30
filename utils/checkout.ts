import type { CheckoutAddress, CheckoutContact, CheckoutStateSnapshot, CheckoutStep, CheckoutSummary } from '~~/types/checkout'

export const CHECKOUT_STEPS: readonly { id: CheckoutStep, label: string }[] = [
  { id: 'contact', label: 'Contact' },
  { id: 'shipping', label: 'Shipping' },
  { id: 'payment', label: 'Payment' },
  { id: 'review', label: 'Review' },
]

export const US_STATES: readonly { label: string, value: string }[] = [
  { label: 'Alabama', value: 'AL' },
  { label: 'Alaska', value: 'AK' },
  { label: 'Arizona', value: 'AZ' },
  { label: 'Arkansas', value: 'AR' },
  { label: 'California', value: 'CA' },
  { label: 'Colorado', value: 'CO' },
  { label: 'Connecticut', value: 'CT' },
  { label: 'Delaware', value: 'DE' },
  { label: 'Florida', value: 'FL' },
  { label: 'Georgia', value: 'GA' },
  { label: 'Hawaii', value: 'HI' },
  { label: 'Idaho', value: 'ID' },
  { label: 'Illinois', value: 'IL' },
  { label: 'Indiana', value: 'IN' },
  { label: 'Iowa', value: 'IA' },
  { label: 'Kansas', value: 'KS' },
  { label: 'Kentucky', value: 'KY' },
  { label: 'Louisiana', value: 'LA' },
  { label: 'Maine', value: 'ME' },
  { label: 'Maryland', value: 'MD' },
  { label: 'Massachusetts', value: 'MA' },
  { label: 'Michigan', value: 'MI' },
  { label: 'Minnesota', value: 'MN' },
  { label: 'Mississippi', value: 'MS' },
  { label: 'Missouri', value: 'MO' },
  { label: 'Montana', value: 'MT' },
  { label: 'Nebraska', value: 'NE' },
  { label: 'Nevada', value: 'NV' },
  { label: 'New Hampshire', value: 'NH' },
  { label: 'New Jersey', value: 'NJ' },
  { label: 'New Mexico', value: 'NM' },
  { label: 'New York', value: 'NY' },
  { label: 'North Carolina', value: 'NC' },
  { label: 'North Dakota', value: 'ND' },
  { label: 'Ohio', value: 'OH' },
  { label: 'Oklahoma', value: 'OK' },
  { label: 'Oregon', value: 'OR' },
  { label: 'Pennsylvania', value: 'PA' },
  { label: 'Rhode Island', value: 'RI' },
  { label: 'South Carolina', value: 'SC' },
  { label: 'South Dakota', value: 'SD' },
  { label: 'Tennessee', value: 'TN' },
  { label: 'Texas', value: 'TX' },
  { label: 'Utah', value: 'UT' },
  { label: 'Vermont', value: 'VT' },
  { label: 'Virginia', value: 'VA' },
  { label: 'Washington', value: 'WA' },
  { label: 'West Virginia', value: 'WV' },
  { label: 'Wisconsin', value: 'WI' },
  { label: 'Wyoming', value: 'WY' },
]

export type CheckoutFieldErrors<T extends string = string> = Partial<Record<T, string>>

export function validateCheckoutContact(contact: CheckoutContact): CheckoutFieldErrors<keyof CheckoutContact> {
  const errors: CheckoutFieldErrors<keyof CheckoutContact> = {}
  const email = contact.email.trim()
  if (!email) errors.email = 'Enter your email address.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.'
  return errors
}

export function validateCheckoutAddress(address: CheckoutAddress): CheckoutFieldErrors<keyof CheckoutAddress> {
  const errors: CheckoutFieldErrors<keyof CheckoutAddress> = {}
  if (!address.firstName.trim()) errors.firstName = 'Enter a first name.'
  if (!address.lastName.trim()) errors.lastName = 'Enter a last name.'
  if (!address.phone.trim()) errors.phone = 'Enter a phone number.'
  if (!address.address1.trim()) errors.address1 = 'Enter a street address.'
  if (!address.city.trim()) errors.city = 'Enter a city.'
  if (!address.state.trim()) errors.state = 'Select a state.'
  if (!/^\d{5}(?:-\d{4})?$/.test(address.zipCode.trim())) errors.zipCode = 'Enter a valid ZIP code.'
  if (!address.country.trim()) errors.country = 'Select a country.'
  return errors
}

export function getFirstIncompleteCheckoutStep(snapshot: CheckoutStateSnapshot): CheckoutStep {
  if (Object.keys(validateCheckoutContact(snapshot.contact)).length) return 'contact'
  if (Object.keys(validateCheckoutAddress(snapshot.address)).length || !snapshot.shippingMethodId) return 'shipping'
  if (!snapshot.paymentProvider) return 'payment'
  return 'review'
}

export function calculateCheckoutTotal(summary: Pick<CheckoutSummary, 'subtotal' | 'discount' | 'shipping' | 'tax'>): number {
  return Math.max(0, summary.subtotal - summary.discount + summary.shipping + summary.tax)
}
