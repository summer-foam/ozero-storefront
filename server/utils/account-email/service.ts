import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import type { AccountEmailChallenge, AccountEmailVerified } from '~~/types/account-email'
import type { AccountMailTransport } from '../account-mail/transport'
import { emailChangedMail, verificationMail } from '../account-mail/templates'
import { CustomerAuthError } from '../shopify/customer-auth'
import type { EmailStore } from './storage'

interface BoundSession { user: { id: string; email: string }; sessionKey: string }
interface Challenge {
  requestId: string; customerId: string; sessionHash: string; oldEmail: string; newEmail: string
  oldHash: string; newHash: string; expiresAt: number; resendAt: number; attempts: number; locale: 'en' | 'ja' | 'ko'
  state: 'sending' | 'ready' | 'delivery_failed' | 'updating' | 'uncertain' | 'confirmed' | 'completed' | 'rejected'
  confirmedAt?: number; notification?: 'pending' | 'sent' | 'failed'
}
interface CustomerEmailRecord { sends: number[]; challenge?: Challenge }
export interface EmailCustomerGateway {
  readEmail(customerId: string): Promise<string>
  updateEmail(customerId: string, email: string): Promise<{ ok: boolean }>
}
interface Dependencies { store: EmailStore; secret: string; mail: AccountMailTransport; customers: EmailCustomerGateway; revoke(customerId: string, at?: number): Promise<void>; now?: () => number }
const badCode = () => new CustomerAuthError(400, 'Invalid or expired verification request.')
const uncertain = () => new CustomerAuthError(409, 'The email update is being confirmed. Retry this verification later; do not start another change.')
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const emailValue = (value: unknown): string => {
  if (typeof value !== 'string' || value.length > 254 || /[\r\n]/.test(value) || !/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(value.trim())) throw new CustomerAuthError(400, 'Please enter a valid email address.')
  return value.trim().toLowerCase()
}

export function createEmailChangeService(deps: Dependencies) {
  const now = deps.now || Date.now
  const hash = (...parts: string[]) => createHmac('sha256', deps.secret).update(JSON.stringify(parts)).digest('hex')
  const codeMatches = (actual: unknown, expected: string, c: Challenge, side: string) => typeof actual === 'string' && /^\d{6}$/.test(actual)
    && timingSafeEqual(Buffer.from(hash(c.requestId, c.customerId, c.sessionHash, c.newEmail, side, actual), 'hex'), Buffer.from(expected, 'hex'))
  const recordKey = (id: string) => `challenge:${id}`
  const save = (id: string, record: CustomerEmailRecord) => deps.store.write(recordKey(id), record)
  async function finish(record: CustomerEmailRecord): Promise<AccountEmailVerified> {
    const c = record.challenge!
    c.state = 'confirmed'; c.confirmedAt ??= now(); c.notification ??= 'pending'
    await save(c.customerId, record)
    await deps.revoke(c.customerId, c.confirmedAt)
    // Persist consumed state before any notification. Failure or crash must never replay the mutation.
    c.state = 'completed'; await save(c.customerId, record)
    try {
      await deps.mail.send(emailChangedMail(c.oldEmail, c.locale, 'old', c.requestId))
      await deps.mail.send(emailChangedMail(c.newEmail, c.locale, 'new', c.requestId))
      c.notification = 'sent'
    } catch { c.notification = 'failed' }
    // The customer change and revocation already succeeded. Notification bookkeeping cannot roll them back.
    await save(c.customerId, record).catch(() => {})
    return { ok: true, requiresLogin: true }
  }
  async function reconcile(record: CustomerEmailRecord): Promise<AccountEmailVerified> {
    const c = record.challenge!
    if (c.state === 'confirmed') return finish(record)
    c.state = 'uncertain'; await save(c.customerId, record)
    let current: string
    try { current = emailValue(await deps.customers.readEmail(c.customerId)) } catch { throw uncertain() }
    if (current === c.newEmail) return finish(record)
    throw uncertain()
  }
  return {
    async start(session: BoundSession, input: unknown): Promise<AccountEmailChallenge> {
      const body = object(input)
      const newEmail = emailValue(body.newEmail)
      const oldEmail = emailValue(session.user.email)
      if (oldEmail === newEmail) throw new CustomerAuthError(400, 'Enter a different email address.')
      if (body.locale !== undefined && body.locale !== 'en' && body.locale !== 'ja' && body.locale !== 'ko') throw new CustomerAuthError(400, 'Invalid language.')
      return deps.store.lock(recordKey(session.user.id), async () => {
        const record = await deps.store.read<CustomerEmailRecord>(recordKey(session.user.id)) || { sends: [] }
        const prior = record.challenge
        if (prior && ['updating', 'uncertain', 'confirmed'].includes(prior.state)) {
          await reconcile(record)
          throw new CustomerAuthError(409, 'Your email has changed. Please sign in again.')
        }
        const currentTime = now()
        record.sends = record.sends.filter(sentAt => sentAt > currentTime - 3600_000)
        if ((prior && prior.resendAt > currentTime) || record.sends.length >= 5) throw new CustomerAuthError(429, 'Too many verification requests. Please try again later.')
        const currentEmail = emailValue(await deps.customers.readEmail(session.user.id))
        if (currentEmail !== oldEmail) throw new CustomerAuthError(409, 'Your email has changed. Please sign in again.')
        const requestId = randomBytes(24).toString('base64url')
        const oldCode = String(randomInt(0, 1_000_000)).padStart(6, '0')
        const newCode = String(randomInt(0, 1_000_000)).padStart(6, '0')
        const sessionHash = hash(session.sessionKey)
        const challenge: Challenge = {
          requestId, customerId: session.user.id, sessionHash, oldEmail, newEmail,
          oldHash: hash(requestId, session.user.id, sessionHash, newEmail, 'old', oldCode),
          newHash: hash(requestId, session.user.id, sessionHash, newEmail, 'new', newCode),
          expiresAt: currentTime + 600_000, resendAt: currentTime + 60_000, attempts: 0,
          locale: body.locale === 'ja' || body.locale === 'ko' ? body.locale : 'en', state: 'sending',
        }
        record.challenge = challenge; record.sends.push(currentTime)
        await save(session.user.id, record)
        try {
          await deps.mail.send(verificationMail(oldEmail, oldCode, challenge.locale, 'old', requestId))
          await deps.mail.send(verificationMail(newEmail, newCode, challenge.locale, 'new', requestId))
          challenge.state = 'ready'; await save(session.user.id, record)
        } catch {
          challenge.state = 'delivery_failed'; await save(session.user.id, record)
          throw new CustomerAuthError(502, 'Verification email could not be delivered. Please retry later.')
        }
        return { requestId, expiresAt: challenge.expiresAt, resendAt: challenge.resendAt }
      })
    },
    async verify(session: BoundSession, input: unknown): Promise<AccountEmailVerified> {
      const body = object(input)
      return deps.store.lock(recordKey(session.user.id), async () => {
        const record = await deps.store.read<CustomerEmailRecord>(recordKey(session.user.id))
        const c = record?.challenge
        if (!c || c.customerId !== session.user.id || c.sessionHash !== hash(session.sessionKey) || c.requestId !== body.requestId) throw badCode()
        if (c.state === 'completed') throw new CustomerAuthError(409, 'This verification request has already been used. Please sign in again.')
        if (['updating', 'uncertain', 'confirmed'].includes(c.state)) return reconcile(record!)
        if (c.state !== 'ready' || c.expiresAt <= now() || c.attempts >= 5) throw badCode()
        c.attempts++
        await save(session.user.id, record!)
        const oldValid = codeMatches(body.oldCode, c.oldHash, c, 'old')
        const newValid = codeMatches(body.newCode, c.newHash, c, 'new')
        if (!oldValid || !newValid) throw badCode()
        if (emailValue(await deps.customers.readEmail(c.customerId)) !== c.oldEmail) {
          c.state = 'rejected'; await save(c.customerId, record!)
          throw new CustomerAuthError(409, 'Your email has changed. Please sign in again.')
        }
        c.state = 'updating'; await save(c.customerId, record!)
        let result: { ok: boolean }
        try { result = await deps.customers.updateEmail(c.customerId, c.newEmail) } catch { return reconcile(record!) }
        if (!result.ok) {
          c.state = 'rejected'; await save(c.customerId, record!)
          throw new CustomerAuthError(422, 'This email address could not be saved. Please use a different address or contact support.')
        }
        return finish(record!)
      })
    },
  }
}
