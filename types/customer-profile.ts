export type CustomerGender = '' | 'female' | 'male' | 'non_binary' | 'prefer_not_to_say'

export interface CustomerProfileInput {
  firstName: string
  lastName: string
  nickname: string
  birthday: string
  gender: CustomerGender
  acceptsMarketing: boolean
}

export interface CustomerProfile extends CustomerProfileInput {
  id: string
  email: string
}

export interface CustomerAddressInput {
  firstName: string
  lastName: string
  company: string
  address1: string
  address2: string
  city: string
  provinceCode: string
  countryCode: string
  zip: string
  phone: string
  isDefault: boolean
}

export interface CustomerAddress extends CustomerAddressInput {
  id: string
}
