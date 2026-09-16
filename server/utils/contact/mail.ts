import { createHash } from 'node:crypto'
import type { ContactSubmission } from '~~/types/contact'
import type { AccountMailConfig, AccountMailMessage } from '../account-mail/transport'
import { ContactError } from './guard'

export interface ContactMailConfig {
  provider?: string; from?: string; to?: string; resendApiKey?: string; httpUrl?: string; httpToken?: string
  plunkApiUrl?: string; plunkApiKey?: string
}
export interface ResolvedContactMailConfig extends AccountMailConfig { to: string }
const emailPattern = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/
const clean = (value: unknown) => typeof value === 'string' ? value.trim() : ''

export function resolveContactMailConfig(contact: ContactMailConfig = {}, account: Partial<AccountMailConfig> = {}): ResolvedContactMailConfig {
  const to = clean(contact.to)
  if (!emailPattern.test(to) || /[\r\n]/.test(to)) throw new ContactError(503, 'unavailable')
  return {
    provider: clean(contact.provider) || clean(account.provider), from: clean(contact.from) || clean(account.from), to,
    resendApiKey: clean(contact.resendApiKey) || clean(account.resendApiKey), httpUrl: clean(contact.httpUrl) || clean(account.httpUrl),
    httpToken: clean(contact.httpToken) || clean(account.httpToken),
    plunkApiUrl: clean(contact.plunkApiUrl) || clean(account.plunkApiUrl), plunkApiKey: clean(contact.plunkApiKey) || clean(account.plunkApiKey),
    smtpHost: clean(account.smtpHost), smtpPort: account.smtpPort,
    smtpSecure: account.smtpSecure, smtpUser: clean(account.smtpUser), smtpPassword: clean(account.smtpPassword),
  }
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
const categoryLabels = { 'order-support': 'Order support', 'product-advice': 'Product advice', 'returns-shipping': 'Returns and shipping', general: 'General question' } as const

export function buildContactMail(input: ContactSubmission, recipient: string): AccountMailMessage {
  const fields: Array<[string, string]> = [
    ['Request ID', input.requestId], ['Name', input.name], ['Email', input.email], ['Phone', input.phone || '—'],
    ['Category', categoryLabels[input.category as keyof typeof categoryLabels]], ['Subject', input.subject],
    ['Order number', input.orderNumber || '—'], ['Locale', input.locale || 'en'], ['Message', input.message],
    ['Attachments', input.attachments.length ? input.attachments.map(file => file.filename).join(', ') : '—'],
  ]
  const text = fields.map(([label, value]) => `${label}: ${value}`).join('\n')
  const html = `<table>${fields.map(([label, value]) => `<tr><th align="left" valign="top">${escapeHtml(label)}</th><td>${escapeHtml(value).replace(/\r?\n/g, '<br>')}</td></tr>`).join('')}</table>`
  const digest = createHash('sha256').update(JSON.stringify({
    name: input.name,
    email: input.email,
    phone: input.phone,
    category: input.category,
    subject: input.subject,
    message: input.message,
    orderNumber: input.orderNumber,
    locale: input.locale,
    attachments: input.attachments,
  })).digest('hex').slice(0, 24)
  return {
    to: recipient, replyTo: input.email,
    subject: `[Contact] ${categoryLabels[input.category as keyof typeof categoryLabels]}: ${input.subject}`,
    text, html, idempotencyKey: `contact/${input.requestId}/${digest}`, attachments: input.attachments,
  }
}
