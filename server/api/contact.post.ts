import { createHmac } from 'node:crypto'
import { defineEventHandler, isError, send, setResponseHeader, setResponseStatus } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { $fetch } from 'ofetch'
import type { ContactSubmitResponse, ContactSubmission } from '~~/types/contact'
import { createAccountMailTransport } from '~~/server/utils/account-mail/transport'
import { CONTACT_MAX_BODY_BYTES, ContactError, validateContactSubmission } from '~~/server/utils/contact/guard'
import { buildContactMail, resolveContactMailConfig, type ContactMailConfig } from '~~/server/utils/contact/mail'
import { guardPublicMutation } from '~~/server/utils/security/route-guards'
import { createSecurityRateLimiter, type SecurityRateLimiter } from '~~/server/utils/security/rate-limit'
import type { TrustedClientIpHeader } from '~~/server/utils/security/client-ip'
import { TurnstileError, verifyTurnstile } from '~~/server/utils/security/turnstile'

const FIFTEEN_MINUTES = 15 * 60_000
let limiter: SecurityRateLimiter | undefined
const activeBodyReads = new Set<string>()

function contactLimiter(rateLimitKey: string): SecurityRateLimiter {
  if (!rateLimitKey.trim()) return createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
  return limiter ??= createSecurityRateLimiter({ capacity: 20_000, hmacKey: rateLimitKey })
}

function acquireBodyRead(rateLimitKey: string, clientIp: string, onLimited: () => void): () => void {
  const digest = createHmac('sha256', rateLimitKey).update('public:contact:body').update('\0').update(clientIp).digest('hex')
  if (activeBodyReads.has(digest)) {
    onLimited()
    throw new ContactError(429, 'rateLimited')
  }
  activeBodyReads.add(digest)
  let active = true
  return () => {
    if (!active) return
    active = false
    activeBodyReads.delete(digest)
  }
}

const messages: Record<number, string> = {
  400: 'Check the submitted fields and try again.', 403: 'Contact request could not be verified.',
  413: 'Attachments exceed the allowed limits.', 415: 'Contact requests must use JSON.',
  429: 'Too many contact requests. Try again later.', 502: 'Your message could not be sent. Try again later.',
  503: 'Contact service is temporarily unavailable.',
}

function contactFailure(error: unknown): ContactError {
  if (error instanceof ContactError) return error
  if (!isError(error)) return new ContactError(502, 'sendFailed')
  if (error.statusCode === 413) return new ContactError(413, 'tooLarge')
  if (error.statusCode === 429) return new ContactError(429, 'rateLimited')
  if (error.statusCode === 503) return new ContactError(503, 'unavailable')
  if ([400, 403, 415].includes(error.statusCode)) return new ContactError(error.statusCode, 'invalid')
  return new ContactError(502, 'sendFailed')
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  const config = useRuntimeConfig(event) as unknown as {
    public: { siteUrl?: string }
    security?: { rateLimitKey?: string, trustedClientIpHeader?: string }
    contactClientIpHeader?: string
    contactCaptchaProvider?: string
    turnstileManagedSecret?: string
    turnstileHostnames?: string
    contactEmail?: ContactMailConfig
    accountEmail?: Parameters<typeof resolveContactMailConfig>[1]
  }
  const rateLimitKey = String(config.security?.rateLimitKey ?? '')
  const captchaProvider = String(config.contactCaptchaProvider ?? 'none')
  const sharedTrustedHeader = String(config.security?.trustedClientIpHeader ?? '')
  const trustedHeader = (sharedTrustedHeader.trim()
    ? sharedTrustedHeader
    : String(config.contactClientIpHeader ?? '').trim().toLowerCase()) as TrustedClientIpHeader
  let input: ContactSubmission | undefined
  let captchaToken: unknown
  try {
    return await guardPublicMutation(event, {
      allowedOrigin: String(config.public.siteUrl || ''),
      maxBytes: CONTACT_MAX_BODY_BYTES,
      trustedHeader,
      limiter: () => contactLimiter(rateLimitKey),
      ipLimits: clientIp => [{ scope: 'public:contact:ip:5:15m', identifier: clientIp, limit: 5, windowMs: FIFTEEN_MINUTES }],
      beforeBody: clientIp => acquireBodyRead(rateLimitKey, clientIp, () => setResponseHeader(event, 'Retry-After', 1)),
      businessLimits: (body) => {
        captchaToken = body && typeof body === 'object' && !Array.isArray(body)
          ? (body as Record<string, unknown>).captchaToken
          : undefined
        const submission = captchaProvider === 'turnstile' && body && typeof body === 'object' && !Array.isArray(body)
          ? { ...body, captchaToken: undefined }
          : body
        input = validateContactSubmission(submission)
        return []
      },
    }, async ({ clientIp }) => {
      setResponseHeader(event, 'Cache-Control', 'private, no-store')
      try {
        await verifyTurnstile({
          provider: captchaProvider,
          token: captchaToken,
          secret: config.turnstileManagedSecret,
          hostnames: config.turnstileHostnames,
          action: 'contact',
          remoteIp: clientIp,
        })
      }
      catch (error) {
        if (!(error instanceof TurnstileError)) throw error
        const code = error.statusCode === 503
          ? 'unavailable'
          : typeof captchaToken !== 'string' || !captchaToken.trim() ? 'captchaRequired' : 'captchaFailed'
        throw new ContactError(error.statusCode, code)
      }
      const mailConfig = resolveContactMailConfig(config.contactEmail, config.accountEmail)
      let transport
      try { transport = createAccountMailTransport(mailConfig, $fetch) } catch { throw new ContactError(503, 'unavailable') }
      try { await transport.send(buildContactMail(input!, mailConfig.to)) } catch { throw new ContactError(502, 'sendFailed') }
      return { ok: true, message: 'Thank you for your message.' } satisfies ContactSubmitResponse
    })
  } catch (error) {
    const failure = contactFailure(error)
    const statusMessage = messages[failure.statusCode] || messages[502]!
    setResponseStatus(event, failure.statusCode, statusMessage)
    return send(event, JSON.stringify({
      error: true, statusCode: failure.statusCode, statusMessage, message: statusMessage,
      data: { code: failure.code, ...(failure.errors ? { errors: failure.errors } : {}) },
    }), 'application/json')
  }
})
