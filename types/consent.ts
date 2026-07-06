export type ConsentCategory = 'necessary' | 'preferences' | 'analytics' | 'marketing'

export type ConsentSource = 'banner' | 'preference_center' | 'gpc'

export type ConsentCategoryState = Record<ConsentCategory, boolean>

export interface ConsentCategoryDetails {
  key: ConsentCategory
  title: string
  description: string
  required: boolean
}

export interface CookieConsentState {
  version: string
  updatedAt: string
  categories: ConsentCategoryState
  doNotSellOrShare: boolean
  source: ConsentSource
}

export interface ConsentPreferencesInput {
  preferences: boolean
  analytics: boolean
  marketing: boolean
  doNotSellOrShare?: boolean
}
