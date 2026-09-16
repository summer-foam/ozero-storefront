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
  plunkApiUrl?: string; plunkApiKey?: string
  smtpHost?: string; smtpPort?: number; smtpSecure?: boolean; smtpUser?: string; smtpPassword?: string
}
/** A deployment can inject an SMTP implementation without coupling the verification service to a mail library. */
export type SmtpTransportFactory = (config: AccountMailConfig) => AccountMailTransport
export interface PlunkMailConfig { apiUrl: string; apiKey: string; from: string }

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
  let plunkClient: ReturnType<typeof createPlunkMailClient> | undefined
  if (config.provider === 'resend') { endpoint = 'https://api.resend.com/emails'; token = config.resendApiKey || '' }
  else if (config.provider === 'http') {
    try {
      const url = new URL(config.httpUrl || '')
      if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw unavailable()
      endpoint = url.toString()
    } catch { throw unavailable() }
    token = config.httpToken || ''
  } else if (config.provider === 'plunk') {
    try { plunkClient = createPlunkMailClient({ apiUrl: config.plunkApiUrl || '', apiKey: config.plunkApiKey || '', from: config.from }, fetcher) }
    catch { throw unavailable() }
    endpoint = ''
    token = ''
  } else throw unavailable()
  if (!plunkClient && (!token || /[\r\n]/.test(token))) throw unavailable()
  return {
    async send(message) {
      const email = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/
      if (!email.test(message.to) || /[\r\n]/.test(message.subject)
        || (message.replyTo !== undefined && !email.test(message.replyTo))
        || message.attachments?.some(file => !file.filename || /[\r\n]/.test(file.filename) || !file.type || !file.content)) {
        throw new CustomerAuthError(400, 'Invalid email message.')
      }
      try {
        if (plunkClient) { await plunkClient.send(message); return }
        const body: Record<string, unknown> = {
          from: config.from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }
        if (message.replyTo) body.reply_to = message.replyTo
        if (message.attachments?.length) body.attachments = message.attachments.map(file => ({ filename: file.filename, content: file.content, content_type: file.type }))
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

export function createPlunkMailClient(config: PlunkMailConfig, fetcher: $Fetch = ofetch) {
  const url = new URL(config.apiUrl)
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search
    || !config.apiKey.startsWith('sk_') || /[\r\n]/.test(config.apiKey)) throw new Error('Invalid Plunk configuration')
  const endpoint = new URL('/v1/send', url).toString()
  parsePlunkSender(config.from)
  return {
    async send(message: AccountMailMessage, from = config.from): Promise<string> {
      const body: Record<string, unknown> = {
        from: parsePlunkSender(from),
        to: message.to,
        subject: message.subject,
        body: message.html,
      }
      if (message.replyTo) body.reply = message.replyTo
      if (message.attachments?.length) body.attachments = message.attachments.map(file => ({
        filename: file.filename, content: file.content, contentType: file.type,
      }))
      const result = await fetcher<{ success?: boolean; data?: { emails?: Array<{ email?: string }> } }>(endpoint, {
        method: 'POST', retry: 0, timeout: 10_000, redirect: 'error',
        headers: { Authorization: `Bearer ${config.apiKey}`, 'Idempotency-Key': message.idempotencyKey },
        body,
      })
      const receipt = result?.data?.emails?.[0]?.email
      if (result?.success !== true || !receipt || typeof receipt !== 'string') throw new Error('Missing receipt')
      return receipt
    },
  }
}

function parsePlunkSender(value: string): { email: string; name?: string } {
  const email = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/
  const named = value.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/)
  if (named) {
    const address = named[2]!.trim()
    const name = named[1]!.trim().replace(/^"|"$/g, '')
    if (!email.test(address) || !name) throw new Error('Invalid sender')
    return { name, email: address }
  }
  const address = value.trim()
  if (!email.test(address)) throw new Error('Invalid sender')
  return { email: address }
}
