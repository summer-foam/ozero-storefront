export type ContactCategory = 'order-support' | 'product-advice' | 'returns-shipping' | 'general'
export type ContactLocale = 'en' | 'ja' | 'ko'

export interface ContactCategoryOption {
  value: ContactCategory
  label: string
  description: string
}

export interface ContactFormInput {
  name: string
  email: string
  phone?: string
  category: ContactCategory | ''
  subject: string
  message: string
  orderNumber?: string
  company?: string
  locale?: ContactLocale
  captchaToken?: string
}

export interface ContactAttachment {
  filename: string
  type: 'image/jpeg' | 'image/png' | 'image/webp'
  content: string
}

export interface ContactSubmission extends ContactFormInput {
  requestId: string
  attachments: ContactAttachment[]
}

export interface ContactSubmitResponse {
  ok: true
  message: string
}

export type ContactFormField = keyof ContactFormInput
export type ContactFieldErrorCode = 'required' | 'email' | 'category' | 'tooLong' | 'messageShort' | 'invalid'
export type ContactFormErrors = Partial<Record<ContactFormField, ContactFieldErrorCode>>
export type ContactErrorCode = 'invalid' | 'tooLarge' | 'tooManyFiles' | 'fileType' | 'rateLimited' | 'unavailable' | 'sendFailed' | 'captchaRequired' | 'captchaFailed'
