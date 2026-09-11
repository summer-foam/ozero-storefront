import { describe, expect, it } from 'vitest'
import {
  CONTACT_CATEGORY_OPTIONS,
  hasContactHoneypot,
  normalizeContactForm,
  validateContactForm,
} from '../../../utils/contact'
import type { ContactFormInput } from '../../../types/contact'

const validInput: ContactFormInput = {
  name: 'Ada Lovelace',
  email: 'shopper@example.com',
  phone: '+1 415 555 0100',
  category: 'order-support',
  subject: 'Where is my order?',
  message: 'I need help finding the shipment for my winter gloves.',
  orderNumber: 'OZERO-1001',
  company: '',
  locale: 'en',
}

describe('contact form contract', () => {
  it('accepts a category and an independent free-text subject', () => {
    expect(validateContactForm(validInput)).toEqual({})
  })

  it('returns stable error codes for missing required fields', () => {
    expect(validateContactForm({ name: '', email: '', category: '', subject: '', message: '' })).toEqual({
      name: 'required', email: 'required', category: 'required', subject: 'required', message: 'required',
    })
  })

  it('distinguishes malformed email, unknown category and a short message', () => {
    expect(validateContactForm({ ...validInput, email: 'bad', category: 'partnership', message: 'Too short.' })).toMatchObject({
      email: 'email', category: 'category', message: 'messageShort',
    })
  })

  it.each([
    ['name', 'a'.repeat(101)],
    ['email', `${'a'.repeat(250)}@example.com`],
    ['phone', '1'.repeat(41)],
    ['subject', 'a'.repeat(161)],
    ['message', 'a'.repeat(5001)],
    ['orderNumber', 'a'.repeat(65)],
  ] as const)('rejects an overlong %s', (field, value) => {
    expect(validateContactForm({ ...validInput, [field]: value })).toHaveProperty(field, 'tooLong')
  })

  it.each(['name', 'email', 'phone', 'subject', 'orderNumber'] as const)('rejects control characters in %s', field => {
    expect(validateContactForm({ ...validInput, [field]: `safe\r\nBcc: attacker@example.com` })).toHaveProperty(field, 'invalid')
  })

  it('normalizes accepted values without inventing optional fields', () => {
    expect(normalizeContactForm({ ...validInput, name: ' Ada Lovelace ', email: ' Shopper@Example.com ', phone: ' ', company: undefined })).toEqual({
      name: 'Ada Lovelace', email: 'shopper@example.com', category: 'order-support', subject: 'Where is my order?',
      message: 'I need help finding the shipment for my winter gloves.', orderNumber: 'OZERO-1001', locale: 'en',
    })
  })

  it('keeps the honeypot and exposes stable category values', () => {
    expect(hasContactHoneypot({ company: 'Bot Company' })).toBe(true)
    expect(hasContactHoneypot({ company: '' })).toBe(false)
    expect(CONTACT_CATEGORY_OPTIONS.map(option => option.value)).toEqual([
      'order-support', 'product-advice', 'returns-shipping', 'general',
    ])
  })
})
