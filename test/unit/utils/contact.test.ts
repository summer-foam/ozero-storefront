import { describe, expect, it } from 'vitest'
import {
  CONTACT_SUBJECT_OPTIONS,
  buildContactApiPayload,
  hasContactHoneypot,
  validateContactForm,
} from '../../../utils/contact'
import type { ContactFormInput } from '../../../types/contact'

const validInput: ContactFormInput = {
  name: 'Ada Lovelace',
  email: 'shopper@example.com',
  subject: 'order-support',
  message: 'I need help choosing the right glove size for winter commuting.',
  company: '',
}

describe('contact utils', () => {
  it('accepts a complete contact form submission', () => {
    expect(validateContactForm(validInput)).toEqual({})
  })

  it('requires name, email, subject, and message', () => {
    expect(validateContactForm({
      name: '',
      email: '',
      subject: '',
      message: '',
      company: '',
    })).toMatchObject({
      name: 'Enter your name.',
      email: 'Enter your email address.',
      subject: 'Choose a topic.',
      message: 'Enter a message.',
    })
  })

  it('rejects invalid email and too-short message values', () => {
    expect(validateContactForm({
      ...validInput,
      email: 'bad-email',
      message: 'Too short.',
    })).toMatchObject({
      email: 'Enter a valid email address.',
      message: 'Message must be at least 20 characters.',
    })
  })

  it('rejects subjects outside the supported option list', () => {
    expect(validateContactForm({
      ...validInput,
      subject: 'partnership',
    })).toMatchObject({
      subject: 'Choose a topic.',
    })
  })

  it('detects honeypot spam without blocking empty honeypot submissions', () => {
    expect(hasContactHoneypot({ ...validInput, company: 'Bot Company' })).toBe(true)
    expect(hasContactHoneypot(validInput)).toBe(false)
  })

  it('maps the public form into the Tarbo leaveword payload', () => {
    expect(buildContactApiPayload(validInput)).toEqual({
      contactName: 'Ada Lovelace',
      email: 'shopper@example.com',
      content: '[Order support] I need help choosing the right glove size for winter commuting.',
    })
  })

  it('exposes stable subject options for the contact page', () => {
    expect(CONTACT_SUBJECT_OPTIONS.map(option => option.value)).toEqual([
      'order-support',
      'product-advice',
      'returns-shipping',
      'general',
    ])
  })
})
