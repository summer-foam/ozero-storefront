import type {
  ContactApiPayload,
  ContactFormErrors,
  ContactFormInput,
  ContactSubjectOption,
  ContactSubjectValue,
} from '~~/types/contact'

export const CONTACT_SUBJECT_OPTIONS: ContactSubjectOption[] = [
  {
    value: 'order-support',
    label: 'Order support',
    description: 'Delivery, tracking, order changes, or checkout questions.',
  },
  {
    value: 'product-advice',
    label: 'Product advice',
    description: 'Help choosing warmth, fit, grip, or use-case details.',
  },
  {
    value: 'returns-shipping',
    label: 'Returns and shipping',
    description: 'Return windows, exchanges, shipping timing, or policies.',
  },
  {
    value: 'general',
    label: 'General question',
    description: 'Anything else our customer care team can help with.',
  },
]

const CONTACT_SUBJECT_VALUES = new Set<string>(CONTACT_SUBJECT_OPTIONS.map(option => option.value))
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_MESSAGE_LENGTH = 20

export function isContactSubject(value: string): value is ContactSubjectValue {
  return CONTACT_SUBJECT_VALUES.has(value)
}

export function hasContactHoneypot(input: Pick<ContactFormInput, 'company'>): boolean {
  return Boolean(String(input.company ?? '').trim())
}

export function validateContactForm(input: Partial<ContactFormInput>): ContactFormErrors {
  const errors: ContactFormErrors = {}
  const name = String(input.name ?? '').trim()
  const email = String(input.email ?? '').trim()
  const subject = String(input.subject ?? '').trim()
  const message = String(input.message ?? '').trim()

  if (!name) errors.name = 'Enter your name.'

  if (!email) errors.email = 'Enter your email address.'
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address.'

  if (!subject || !isContactSubject(subject)) errors.subject = 'Choose a topic.'

  if (!message) errors.message = 'Enter a message.'
  else if (message.length < MIN_MESSAGE_LENGTH) errors.message = `Message must be at least ${MIN_MESSAGE_LENGTH} characters.`

  return errors
}

function getContactSubjectLabel(subject: string): string {
  return CONTACT_SUBJECT_OPTIONS.find(option => option.value === subject)?.label ?? 'General question'
}

export function buildContactApiPayload(input: ContactFormInput): ContactApiPayload {
  const subjectLabel = getContactSubjectLabel(input.subject)
  return {
    contactName: input.name.trim(),
    email: input.email.trim(),
    content: `[${subjectLabel}] ${input.message.trim()}`,
  }
}
