import type { ContactCategory, ContactCategoryOption, ContactFormErrors, ContactFormInput } from '~~/types/contact'

export const CONTACT_MAX_FILES = 5
export const CONTACT_MAX_ATTACHMENT_BYTES = 10_000_000
export const CONTACT_CATEGORY_OPTIONS: ContactCategoryOption[] = [
  { value: 'order-support', label: 'Order support', description: 'Delivery, tracking, order changes, or checkout questions.' },
  { value: 'product-advice', label: 'Product advice', description: 'Help choosing warmth, fit, grip, or use-case details.' },
  { value: 'returns-shipping', label: 'Returns and shipping', description: 'Return windows, exchanges, shipping timing, or policies.' },
  { value: 'general', label: 'General question', description: 'Anything else our customer care team can help with.' },
]

const categories = new Set<string>(CONTACT_CATEGORY_OPTIONS.map(option => option.value))
const emailPattern = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/
const limits = { name: 100, email: 254, phone: 40, subject: 160, message: 5_000, orderNumber: 64, company: 200, captchaToken: 2_048 } as const
const hasOneLineControl = (value: string) => Array.from(value).some(char => char.charCodeAt(0) <= 31 || char.charCodeAt(0) === 127)
const hasMessageControl = (value: string) => Array.from(value).some(char => {
  const code = char.charCodeAt(0)
  return (code <= 31 && code !== 9 && code !== 10 && code !== 13) || code === 127
})

export function isContactCategory(value: string): value is ContactCategory {
  return categories.has(value)
}

export function hasContactHoneypot(input: Pick<ContactFormInput, 'company'>): boolean {
  return typeof input.company === 'string' && input.company.trim().length > 0
}

export function validateContactForm(input: Partial<Record<keyof ContactFormInput, unknown>>): ContactFormErrors {
  const errors: ContactFormErrors = {}
  const required = ['name', 'email', 'category', 'subject', 'message'] as const
  for (const field of required) {
    const value = input[field]
    if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) errors[field] = 'required'
    else if (typeof value !== 'string') errors[field] = 'invalid'
  }
  const optional = ['phone', 'orderNumber', 'company', 'captchaToken'] as const
  for (const field of optional) if (input[field] !== undefined && typeof input[field] !== 'string') errors[field] = 'invalid'
  if (input.locale !== undefined && (typeof input.locale !== 'string' || !['en', 'ja', 'ko'].includes(input.locale))) errors.locale = 'invalid'

  for (const field of ['name', 'email', 'phone', 'subject', 'orderNumber', 'company', 'captchaToken'] as const) {
    const value = input[field]
    if (typeof value !== 'string' || errors[field]) continue
    if (value.trim().length > limits[field]) errors[field] = 'tooLong'
    else if (hasOneLineControl(value)) errors[field] = 'invalid'
  }
  if (typeof input.email === 'string' && !errors.email && !emailPattern.test(input.email.trim())) errors.email = 'email'
  if (typeof input.category === 'string' && !errors.category && !isContactCategory(input.category.trim())) errors.category = 'category'
  if (typeof input.message === 'string' && !errors.message) {
    const message = input.message.trim()
    if (message.length > limits.message) errors.message = 'tooLong'
    else if (hasMessageControl(message)) errors.message = 'invalid'
    else if (message.length < 20) errors.message = 'messageShort'
  }
  return errors
}

export function normalizeContactForm(input: ContactFormInput): ContactFormInput {
  const optional = (value: string | undefined) => value?.trim() || undefined
  return {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    ...(optional(input.phone) ? { phone: optional(input.phone) } : {}),
    category: input.category.trim() as ContactCategory,
    subject: input.subject.trim(),
    message: input.message.trim(),
    ...(optional(input.orderNumber) ? { orderNumber: optional(input.orderNumber) } : {}),
    ...(optional(input.company) ? { company: optional(input.company) } : {}),
    ...(input.locale ? { locale: input.locale } : {}),
    ...(optional(input.captchaToken) ? { captchaToken: optional(input.captchaToken) } : {}),
  }
}
