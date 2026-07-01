export type ContactSubjectValue = 'order-support' | 'product-advice' | 'returns-shipping' | 'general'

export interface ContactSubjectOption {
  value: ContactSubjectValue
  label: string
  description: string
}

export interface ContactFormInput {
  name: string
  email: string
  subject: string
  message: string
  company?: string
}

export type ContactFormField = 'name' | 'email' | 'subject' | 'message'

export type ContactFormErrors = Partial<Record<ContactFormField, string>>

export interface ContactApiPayload {
  contactName: string
  email: string
  content: string
}

export interface ContactSubmitResponse {
  ok: true
  message: string
}
