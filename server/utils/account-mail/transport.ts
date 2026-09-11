import { $fetch as ofetch, type $Fetch } from 'ofetch'
import { CustomerAuthError } from '../shopify/customer-auth'

export interface AccountMailAttachment { filename: string; type: string; content: string }
export interface AccountMailMessage {
  to: string
  subject: string
  text: string
  html: string
  idempotencyKey: string
  replyTo?: string
  attachments?: AccountMailAttachment[]
}
export interface AccountMailTransport { send(message: AccountMailMessage): Promise<void> }
export interface AccountMailConfig {
  provider: string; from: string; resendApiKey?: string; httpUrl?: string; httpToken?: string
  smtpHost?: string; smtpPort?: number; smtpSecure?: boolean; smtpUser?: string; smtpPassword?: string
}
/** A deployment can inject an SMTP implementation without coupling the verification service to a mail library. */
export type SmtpTransportFactory = (config: AccountMailConfig) => AccountMailTransport

/** A test sender cannot deliver to two distinct customer mailboxes. Keep single-mail smoke tests available. */
export function assertEmailChangeSender(config: AccountMailConfig): void {
  if (config.provider === 'resend' && /@resend\.dev\s*>?\s*$/i.test(config.from)) {
    throw new CustomerAuthError(503, 'Email changes are temporarily unavailable. Please contact support.')
  }
}

export function createAccountMailTransport(config: AccountMailConfig, fetcher: $Fetch = ofetch, smtp?: SmtpTransportFactory): AccountMailTransport {
  const unavailable = () => new CustomerAuthError(503, 'Account email delivery is not configured.')
  if (!config.from || /[\r\n]/.test(config.from)) throw unavailable()
  if (config.provider === 'smtp') {
    if (!smtp || !config.smtpHost) throw unavailable()
    return smtp(config)
  }
  let endpoint: string
  let token: string
  if (config.provider === 'resend') { endpoint = 'https://api.resend.com/emails'; token = config.resendApiKey || '' }
  else if (config.provider === 'http') {
    try {
      const url = new URL(config.httpUrl || '')
      if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw unavailable()
      endpoint = url.toString()
    } catch { throw unavailable() }
    token = config.httpToken || ''
  } else throw unavailable()
  if (!token || /[\r\n]/.test(token)) throw unavailable()
  return {
    async send(message) {
      const email = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/
      if (!email.test(message.to) || /[\r\n]/.test(message.subject)
        || (message.replyTo !== undefined && !email.test(message.replyTo))
        || message.attachments?.some(file => !file.filename || /[\r\n]/.test(file.filename) || !file.type || !file.content)) {
        throw new CustomerAuthError(400, 'Invalid email message.')
      }
      try {
        const body: Record<string, unknown> = {
          from: config.from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }
        if (message.replyTo) body.reply_to = message.replyTo
        if (message.attachments?.length) {
          body.attachments = message.attachments.map(file => ({
            filename: file.filename,
            content: file.content,
            content_type: file.type,
          }))
        }
        const result = await fetcher<{ id?: string }>(endpoint, {
          method: 'POST', retry: 0, timeout: 10_000, redirect: 'error',
          headers: { Authorization: `Bearer ${token}`, 'Idempotency-Key': message.idempotencyKey },
          body,
        })
        if (!result?.id || typeof result.id !== 'string') throw new Error('Missing receipt')
      } catch { throw new CustomerAuthError(502, 'Verification email could not be delivered. Please retry later.') }
    },
  }
}
